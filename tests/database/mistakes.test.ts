import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit } from "./fake-content";
import {
  addAccounts,
  ana,
  budi,
  formId,
  itemId,
  learnerApi,
  sessionId,
  type LearnerApi,
} from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const quizKey = "STOA-P1-U001-S01-QST-001";
let database: TestDatabase;
let learner: LearnerApi;
let other: LearnerApi;
let run: string;
let quiz: number;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  await database.exec("begin");
  await addAccounts(database);
  await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
    fakeUnit(),
  ]);
  learner = learnerApi(database, ana);
  other = learnerApi(database, budi);
  await learner.onboard();
  await other.onboard();
  run = await learner.call("start_session", await sessionId(database, "STOA-P1-U001-S01"));
  quiz = await itemId(database, quizKey);
});
afterEach(() => database.exec("rollback"));

type Review = { reviewId: string; itemVersionId: number; isRepeat: boolean };
type Mistake = { id: string; review_stage: number; wrong_count: number };
const log = () =>
  learner.read<Mistake>(`
    select id, review_stage, wrong_count,
      extract(epoch from next_review_at - now())::int / 3600 as hours,
      mastered_at is not null as cleared
    from public.mistake_log order by id`);
const mistake = async () => {
  const [entry] = await log();
  if (!entry) throw new Error("No mistake was recorded");
  return entry;
};
const makeDue = (interval = "0 hours") =>
  database.exec(
    `update public.mistake_log set next_review_at = now() - interval '${interval}' where next_review_at is not null`,
  );
const review = async (response: string) => {
  const { reviewId } = await learner.call<Review>("start_review", (await mistake()).id);
  return learner.submitReview(reviewId, response);
};
const wrongForm = async (letter: string) => {
  const attempt = await learner.call<{ attemptId: string }>(
    "start_attempt",
    await formId(database, `ASM-P1-U001-UNIT-${letter}`),
  );
  await learner.call(
    "save_answer",
    attempt.attemptId,
    await itemId(database, `ASM-P1-U001-UNIT-${letter}-GRA-001`),
    "a",
  );
  await learner.submitAttempt(attempt.attemptId);
};

describe("recording mistakes", () => {
  it("MIE-01: stores one record with full provenance and no answer text", async () => {
    await learner.submitActivity(run, quiz, "a");
    expect(
      await learner.read(`
        select m.user_id, u.unit_code, o.outcome_key, m.item_version_id, m.domain, m.concept_key,
          m.error_code, m.source_skill, m.source_type, m.answer_key_version, m.feedback_key,
          m.review_stage, m.wrong_count
        from public.mistake_log m
        join public.units u on u.id = m.unit_id
        join public.learning_outcomes o on o.id = m.outcome_id`),
    ).toEqual([
      {
        user_id: ana,
        unit_code: "P1-U001",
        outcome_key: "LO-P1-GRA-01",
        item_version_id: quiz,
        domain: "grammar",
        concept_key: "grammar.tense.present_simple.affirmative",
        error_code: "verb_form_missing_s",
        source_skill: "grammar",
        source_type: "auto_keyed",
        answer_key_version: 1,
        feedback_key: "FAKE-FEEDBACK",
        review_stage: 1,
        wrong_count: 1,
      },
    ]);
    expect(await log()).toMatchObject([{ hours: 24, cleared: false }]);
  });

  it("MIE-02: ignores a wrong option without a clear cause", async () => {
    await learner.submitActivity(run, quiz, "c");
    expect(await log()).toEqual([]);
  });

  it("MIE-03: ignores Reading and correct answers", async () => {
    await learner.submitActivity(run, await itemId(database, "STOA-P1-U001-S01-QST-002"), "a");
    await learner.submitActivity(run, quiz, "b");
    expect(await log()).toEqual([]);
  });

  it("MIE-13: restarts at stage 1 when the same item is wrong again", async () => {
    await learner.submitActivity(run, quiz, "a");
    await makeDue();
    await review("b");
    await learner.submitActivity(run, quiz, "a");
    expect(await log()).toMatchObject([{ review_stage: 1, wrong_count: 2, hours: 24 }]);
  });

  it("records mistakes from a form after submission", async () => {
    await wrongForm("A");
    expect(await log()).toMatchObject([{ review_stage: 1, wrong_count: 1 }]);
  });
});

describe("reviews", () => {
  beforeEach(() => learner.submitActivity(run, quiz, "a"));

  it("MIE-04, MIE-06: move through every stage, clear, and reopen", async () => {
    const seen: number[] = [];
    for (const [stage, hours] of [
      [2, 72],
      [3, 168],
      [4, null],
    ]) {
      await makeDue();
      const { reviewId, itemVersionId } = await learner.call<Review>(
        "start_review",
        (await mistake()).id,
      );
      seen.push(itemVersionId);
      expect(await learner.submitReview(reviewId, "b")).toMatchObject({
        isCorrect: true,
        counted: true,
        stage,
      });
      expect(await log()).toMatchObject([{ review_stage: stage, wrong_count: 1, hours }]);
    }
    expect(new Set(seen).size).toBe(3);
    expect(await log()).toMatchObject([{ cleared: true }]);
    await expect(learner.call("start_review", (await mistake()).id)).rejects.toThrow(
      "mistake is already cleared",
    );
    await learner.submitActivity(run, quiz, "a");
    expect(await log()).toMatchObject([{ review_stage: 1, wrong_count: 2, hours: 24, cleared: false }]);
  });

  it("MIE-05: return to stage 1 after a wrong answer", async () => {
    await makeDue();
    await review("b");
    await makeDue();
    expect(await review("a")).toMatchObject({
      isCorrect: false,
      counted: true,
      stage: 1,
      correctAnswers: ["b"],
      rationale: "SECRET-RATIONALE",
    });
    expect(await log()).toMatchObject([{ review_stage: 1, wrong_count: 2, hours: 24 }]);
  });

  it("MIE-07: schedule a late review from its completion", async () => {
    await makeDue("240 hours");
    await review("b");
    expect(await log()).toMatchObject([{ review_stage: 2, hours: 72 }]);
  });

  it.each(["b", "a"])("MIE-08: ignore early practice with answer %s", async (response) => {
    const before = await log();
    expect(await review(response)).toMatchObject({ counted: false, stage: 1 });
    expect(await log()).toEqual(before);
    expect(await learner.read("select is_due from public.mistake_reviews")).toEqual([
      { is_due: false },
    ]);
  });

  it("MIE-09: use an equivalent review item without revealing its answer", async () => {
    const issued = await learner.call<Review>("start_review", (await mistake()).id);
    expect(JSON.stringify(issued)).not.toMatch(/SECRET|accepted|rationale/i);
    const { rows } = await database.query(
      "select i.kind from public.items i join public.item_versions v on v.item_id = i.id where v.id = $1",
      [issued.itemVersionId],
    );
    expect(rows).toEqual([{ kind: "review" }]);
  });

  it("MIE-09: never use an item for a different error pattern", async () => {
    const [template] = fakeUnit().items.filter(({ itemKey }) => itemKey.startsWith("REV"));
    const pattern = { conceptKey: "grammar.fake.other", errorCode: "fake_other" };
    await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
      {
        errorPatterns: [{ ...pattern, version: 1, domain: "grammar", label: "Other" }],
        // It would be the fourth unseen item if the pattern were ignored.
        items: [{ ...template, itemKey: "REV-P1-U001-GRA-100", pattern, errors: [] }],
      },
    ]);
    const wrongItem = await itemId(database, "REV-P1-U001-GRA-100");
    for (let n = 0; n < 4; n += 1) {
      const next = await learner.call<Review>("start_review", (await mistake()).id);
      expect(next.itemVersionId).not.toBe(wrongItem);
      await learner.submitReview(next.reviewId, "b");
    }
  });

  it("MIE-10: repeat the least recently seen item when the pool is used up", async () => {
    const issued: Review[] = [];
    for (let n = 0; n < 4; n += 1) {
      const next = await learner.call<Review>("start_review", (await mistake()).id);
      issued.push(next);
      await learner.submitReview(next.reviewId, "b");
      await database.exec(
        "update public.mistake_reviews set issued_at = issued_at - interval '1 hour'",
      );
    }
    expect(issued.map(({ isRepeat }) => isRepeat)).toEqual([false, false, false, true]);
    expect(issued[3]?.itemVersionId).toBe(issued[0]?.itemVersionId);
  });

  it("MIE-11: give two mistakes with one pattern different items", async () => {
    await wrongForm("A");
    const [first, second] = await log();
    const a = await learner.call<Review>("start_review", first?.id);
    const b = await learner.call<Review>("start_review", second?.id);
    expect(a.itemVersionId).not.toBe(b.itemVersionId);
  });

  it("resume an open review instead of issuing another", async () => {
    const { id } = await mistake();
    const first = await learner.call<Review>("start_review", id);
    expect(await learner.call("start_review", id)).toEqual(first);
    expect(await learner.read("select id from public.mistake_reviews")).toHaveLength(1);
  });

  it("MIE-12: count one review once", async () => {
    await makeDue();
    const { reviewId } = await learner.call<Review>("start_review", (await mistake()).id);
    const request = randomUUID();
    const result = await learner.submitReview(reviewId, "b", request);
    expect(await learner.submitReview(reviewId, "b", request)).toEqual(result);
    await expect(learner.submitReview(reviewId, "b")).rejects.toThrow("review is not open");
    expect(await log()).toMatchObject([{ review_stage: 2 }]);
  });

  it("do not accept an empty answer", async () => {
    await expect(review(" ")).rejects.toThrow("answer is required");
  });

  it("RLS-06: refuse another learner's mistake and review", async () => {
    const { id } = await mistake();
    await expect(other.call("start_review", id)).rejects.toThrow("mistake not found");
    const { reviewId } = await learner.call<Review>("start_review", id);
    await expect(other.submitReview(reviewId, "b")).rejects.toThrow("review is not open");
  });
});

describe("learner data", () => {
  const tables = [
    "profiles",
    "consents",
    "user_unit_progress",
    "user_session_progress",
    "activity_responses",
    "assessment_attempts",
    "assessment_responses",
    "mistake_log",
    "mistake_reviews",
    "policy_acceptances",
  ];
  beforeEach(async () => {
    await learner.call("set_consent", "ai_feedback", true, "v1");
    await learner.submitActivity(run, quiz, "a");
    await wrongForm("A");
    await makeDue();
    await review("a");
  });

  it("covers every table that belongs to a learner", async () => {
    const { rows } = await database.query<{ name: string }>(`
      select c.relname as name from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id'
      where n.nspname = 'public' and c.relkind = 'r' order by 1`);
    expect(rows.map(({ name }) => name)).toEqual([...tables].sort());
  });

  it.each(tables)("RLS-03, RLS-04: keeps %s private and read-only", async (table) => {
    expect((await learner.read(`select user_id from public.${table}`)).length).toBeGreaterThan(0);
    expect(await other.read(`select 1 from public.${table} where user_id = $1`, [ana])).toEqual([]);
    for (const api of [learner, other]) {
      await expect(api.read(`delete from public.${table}`)).rejects.toThrow("permission denied");
      await expect(
        api.read(`update public.${table} set user_id = user_id`),
      ).rejects.toThrow("permission denied");
      await expect(
        api.read(`insert into public.${table} default values`),
      ).rejects.toThrow("permission denied");
    }
  });

  it("RLS-03: keeps outcome evidence private", async () => {
    expect((await learner.read("select 1 from public.outcome_evidence")).length).toBeGreaterThan(0);
    expect(await other.read("select 1 from public.outcome_evidence")).toEqual([]);
  });

  it("PRV-10: disappears completely with the account", async () => {
    await database.query("delete from auth.users where id = $1", [ana]);
    for (const table of [...tables.map((name) => `public.${name}`), "private.processed_requests"]) {
      const { rows } = await database.query(`select 1 from ${table} where user_id = $1`, [ana]);
      expect(rows, table).toEqual([]);
    }
  });
});
