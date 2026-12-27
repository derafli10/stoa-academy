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
  type Json,
  type LearnerApi,
} from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const grammarKey = "ASM-P1-U001-UNIT-A-GRA-001";
const listeningKey = "ASM-P1-U001-UNIT-A-LIS-001";

let database: TestDatabase;
let learner: LearnerApi;
let other: LearnerApi;
let grammar: number;
let listening: number;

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
  grammar = await itemId(database, grammarKey);
  listening = await itemId(database, listeningKey);
});
afterEach(() => database.exec("rollback"));

type Attempt = { attemptId: string; items: Json[] };
const start = async (api = learner, letter = "A") =>
  api.call<Attempt>("start_attempt", await formId(database, `ASM-P1-U001-UNIT-${letter}`));
const age = (days: number) =>
  database.exec(
    `update public.assessment_attempts set completed_at = completed_at - interval '${days * 24} hours'`,
  );

describe("taking a form", () => {
  it("returns the questions in order without answers", async () => {
    const attempt = await start();
    expect(attempt.items).toMatchObject([
      { itemVersionId: grammar, position: 1, domain: "GRA", responseType: "choice", response: null },
      { itemVersionId: listening, position: 2, stimulus: { kind: "audio", isScorable: false } },
    ]);
    expect(JSON.stringify(attempt)).not.toMatch(/SECRET|accepted|rationale|transcript/i);
  });

  it("resumes the same attempt with saved answers", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "a");
    const resumed = await start();
    expect(resumed.attemptId).toBe(attemptId);
    expect(resumed.items[0]).toMatchObject({ response: "a" });
  });

  it("lets a learner change or clear an answer before submitting", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "a");
    await learner.call("save_answer", attemptId, grammar, null);
    await learner.submitAttempt(attemptId);
    expect(
      await learner.read("select response_status from public.assessment_responses where item_version_id = $1", [grammar]),
    ).toEqual([{ response_status: "omitted" }]);
  });

  it("ASM-06: hides correctness until the attempt is submitted", async () => {
    const { attemptId } = await start();
    expect(await learner.call("save_answer", attemptId, grammar, "a")).not.toEqual(
      expect.objectContaining({ isCorrect: expect.anything() }),
    );
    expect(
      await learner.read(`
        select distinct response_status, is_correct, awarded_points, answer_key_version
        from public.assessment_responses`),
    ).toEqual([
      { response_status: null, is_correct: null, awarded_points: null, answer_key_version: null },
    ]);
    await expect(learner.call("get_attempt_result", attemptId)).rejects.toThrow(
      "attempt is not completed",
    );
    expect(await learner.read("select * from public.mistake_log")).toEqual([]);
    expect(await learner.read("select * from public.outcome_evidence")).toEqual([]);
  });

  it("ASM-08: rejects an item from another form", async () => {
    const { attemptId } = await start();
    const foreign = await itemId(database, "ASM-P1-U001-UNIT-B-GRA-001");
    await expect(learner.call("save_answer", attemptId, foreign, "a")).rejects.toThrow(
      "item does not belong to this attempt",
    );
  });

  it("RLS-06: refuses another learner's attempt", async () => {
    const { attemptId } = await start();
    await expect(other.call("save_answer", attemptId, grammar, "a")).rejects.toThrow(
      "attempt is not open",
    );
    await expect(other.submitAttempt(attemptId)).rejects.toThrow("attempt is not open");
    await learner.submitAttempt(attemptId);
    await expect(other.call("get_attempt_result", attemptId)).rejects.toThrow(
      "attempt is not completed",
    );
  });
});

describe("submitting a form", () => {
  it("scores, explains and records the evidence", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "b");
    const result = await learner.submitAttempt(attemptId);
    expect(result).toMatchObject({
      rawScore: 1,
      maxScore: 1,
      items: [
        {
          itemVersionId: grammar,
          domain: "GRA",
          prompt: { instruction: "Fake instruction" },
          status: "answered",
          isCorrect: true,
          rationale: "SECRET-RATIONALE",
        },
        { itemVersionId: listening, status: "not_scorable", isCorrect: null, transcript: "SECRET-TRANSCRIPT" },
      ],
    });
    expect(await learner.call("get_attempt_result", attemptId)).toEqual(result);
    expect(
      await learner.read(`
        select status, raw_score, max_score, evidence_completeness::float as complete, policy_version
        from public.assessment_attempts`),
    ).toEqual([
      { status: "completed", raw_score: 1, max_score: 1, complete: 0.5, policy_version: "fake-1" },
    ]);
  });

  it("ASM-11: keeps listening without a recording as NR even when answered", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, listening, "b");
    expect(await learner.submitAttempt(attemptId)).toMatchObject({ rawScore: 0, maxScore: 1 });
    expect(
      await learner.read(`
        select status, awarded_points, not_scorable from public.outcome_evidence
        where outcome_key = 'LO-P1-LIS-01'`),
    ).toEqual([{ status: "NR", awarded_points: null, not_scorable: 1 }]);
  });

  it("ASM-12: reports outcomes outside the form as NR", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "b");
    await learner.submitAttempt(attemptId);
    expect(
      await learner.read("select outcome_key, status from public.outcome_evidence order by 1"),
    ).toEqual([
      { outcome_key: "LO-P1-GRA-01", status: "assessed" },
      { outcome_key: "LO-P1-LIS-01", status: "NR" },
      { outcome_key: "LO-P1-REA-01", status: "NR" },
      { outcome_key: "LO-P1-WRI-01", status: "NR" },
    ]);
  });

  it("ASM-13: returns no band, mastery or phase decision", async () => {
    const { attemptId } = await start();
    expect(JSON.stringify(await learner.submitAttempt(attemptId))).not.toMatch(/band|mastery|phase/i);
  });

  it("ASM-04: returns the saved result when the request is repeated", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "a");
    const request = randomUUID();
    const first = await learner.submitAttempt(attemptId, request);
    expect(await learner.submitAttempt(attemptId, request)).toEqual(first);
    expect(await learner.read("select wrong_count from public.mistake_log")).toEqual([
      { wrong_count: 1 },
    ]);
  });

  it("PRV-12: keeps the learner's answers out of the request record", async () => {
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "typed-by-learner");
    const result = await learner.submitAttempt(attemptId);
    expect(JSON.stringify(result)).toContain("typed-by-learner");
    const { rows } = await database.query("select r::text from private.processed_requests r");
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain("typed-by-learner");
  });

  it("ASM-07: cannot be changed, scored again or retaken", async () => {
    const { attemptId } = await start();
    await learner.submitAttempt(attemptId);
    await expect(learner.call("save_answer", attemptId, grammar, "b")).rejects.toThrow(
      "attempt is not open",
    );
    await expect(learner.submitAttempt(attemptId)).rejects.toThrow("attempt is not open");
    await expect(start()).rejects.toThrow("form was already completed");
  });
});

describe("get_assessments", () => {
  type Assessment = { formId: number; form: string; status: string; opensAt: string | null };
  const list = (api = learner, unit = "P1-U001") =>
    api.call<Assessment[]>("get_assessments", unit);

  it("lists the forms of a unit before the first attempt", async () => {
    expect(await list()).toEqual([
      {
        formId: await formId(database, "ASM-P1-U001-UNIT-A"),
        form: "A",
        status: "not_started",
        // The question without a recording does not count.
        questionCount: 1,
        opensAt: null,
        attemptId: null,
        rawScore: null,
        maxScore: null,
      },
      expect.objectContaining({ form: "B", status: "locked", opensAt: null }),
    ]);
  });

  it("follows the learner's own attempt", async () => {
    const { attemptId } = await start();
    expect(await list()).toMatchObject([{ status: "in_progress", attemptId }, { status: "locked" }]);
    expect(await list(other)).toMatchObject([
      { status: "not_started", attemptId: null },
      { status: "locked" },
    ]);
    await learner.call("save_answer", attemptId, grammar, "b");
    await learner.submitAttempt(attemptId);
    expect(await list()).toMatchObject([
      { status: "completed", attemptId, rawScore: 1, maxScore: 1 },
      { status: "locked" },
    ]);
  });

  it("agrees with start_attempt on when Form B opens", async () => {
    await learner.submitAttempt((await start()).attemptId);
    const [, waiting] = await list();
    const [due] = await learner.read<{ due: Date }>(
      "select completed_at + interval '72 hours' as due from public.assessment_attempts",
    );
    expect(new Date(waiting?.opensAt ?? 0)).toEqual(due?.due);
    await age(3);
    expect((await list())[1]).toMatchObject({ status: "not_started", opensAt: null });
    await start(learner, "B");
    expect((await list())[1]).toMatchObject({ status: "in_progress" });
  });

  it("keeps the version that the learner started", async () => {
    const before = await formId(database, "ASM-P1-U001-UNIT-A");
    await start();
    const unit = fakeUnit();
    await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
      {
        forms: unit.forms
          .filter(({ formKey }) => formKey.endsWith("A"))
          .map((form) => ({ ...form, version: 2 })),
      },
    ]);
    expect((await list())[0]).toMatchObject({ formId: before, status: "in_progress" });
    expect((await list(other))[0]).toMatchObject({
      formId: await formId(database, "ASM-P1-U001-UNIT-A"),
      status: "not_started",
    });
  });

  it("is empty for an unknown unit", async () => {
    expect(await list(learner, "P1-U404")).toEqual([]);
  });
});

describe("ASM-14: Form B", () => {
  it("is closed before Form A is completed", async () => {
    await expect(start(learner, "B")).rejects.toThrow("form is not available yet");
    await start();
    await expect(start(learner, "B")).rejects.toThrow("form is not available yet");
  });

  it("opens exactly three days after Form A", async () => {
    await learner.submitAttempt((await start()).attemptId);
    await age(3);
    await database.exec(
      "update public.assessment_attempts set completed_at = completed_at + interval '1 millisecond'",
    );
    await expect(start(learner, "B")).rejects.toThrow("form is not available yet");
    await database.exec(
      "update public.assessment_attempts set completed_at = completed_at - interval '1 millisecond'",
    );
    expect((await start(learner, "B")).items).toHaveLength(2);
  });

  it("does not let a later form skip the one before it", async () => {
    const unit = fakeUnit();
    const rename = <T>(value: T) =>
      JSON.parse(
        JSON.stringify(value).replaceAll("UNIT-B", "UNIT-C").replaceAll("AUDIO-B", "AUDIO-C"),
      ) as T;
    await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
      {
        stimuli: rename(unit.stimuli.filter(({ stimulusKey }) => stimulusKey.endsWith("AUDIO-B"))),
        items: rename(unit.items.filter(({ itemKey }) => itemKey.includes("UNIT-B"))),
        forms: rename(unit.forms.filter(({ formKey }) => formKey.endsWith("B"))),
      },
    ]);
    await learner.submitAttempt((await start()).attemptId);
    await age(4);
    await expect(start(learner, "C")).rejects.toThrow("form is not available yet");
  });

  it("does not open because another learner finished Form A", async () => {
    await other.submitAttempt((await start(other)).attemptId);
    await age(4);
    await expect(start(learner, "B")).rejects.toThrow("form is not available yet");
  });
});

describe("ASM-15: unit completion", () => {
  const finishSessions = async (numbers: number[]) => {
    for (const n of numbers) {
      const run = await learner.call<string>(
        "start_session",
        await sessionId(database, `STOA-P1-U001-S0${n}`),
      );
      if (n === 1) {
        for (const key of ["QST-001", "QST-002"]) {
          await learner.submitActivity(run, await itemId(database, `STOA-P1-U001-S01-${key}`), "b");
        }
      }
      await learner.completeSession(run);
    }
  };
  const progress = async () =>
    (await learner.read("select status, best_score_percent from public.user_unit_progress"))[0];

  it("needs all five sessions and Form A, in either order", async () => {
    await finishSessions([1, 2, 3, 4]);
    const { attemptId } = await start();
    await learner.call("save_answer", attemptId, grammar, "b");
    await learner.submitAttempt(attemptId);
    expect(await progress()).toEqual({ status: "in_progress", best_score_percent: 100 });
    await finishSessions([5]);
    expect(await progress()).toMatchObject({ status: "completed" });
  });

  it("does not happen without Form A, and repeating a session does not count twice", async () => {
    await finishSessions([1, 2, 3, 4, 4]);
    await learner.submitAttempt((await start()).attemptId);
    expect(await progress()).toMatchObject({ status: "in_progress" });
  });

  it("does not count a session that was only started", async () => {
    await finishSessions([1, 2, 3, 4]);
    await learner.call("start_session", await sessionId(database, "STOA-P1-U001-S05"));
    await learner.submitAttempt((await start()).attemptId);
    expect(await progress()).toMatchObject({ status: "in_progress" });
  });

  it("does not count a form that was only started", async () => {
    await start();
    await finishSessions([1, 2, 3, 4, 5]);
    expect(await progress()).toMatchObject({ status: "in_progress" });
  });

  it("does not happen from sessions alone", async () => {
    await finishSessions([1, 2, 3, 4, 5]);
    expect(await progress()).toMatchObject({ status: "in_progress" });
  });

  it("is possible with a low score, because completion is not mastery", async () => {
    await finishSessions([1, 2, 3, 4, 5]);
    await learner.submitAttempt((await start()).attemptId);
    expect(await progress()).toEqual({ status: "completed", best_score_percent: 0 });
    expect(
      await learner.read("select distinct status from public.outcome_evidence"),
    ).toEqual([{ status: "NR" }]);
  });
});
