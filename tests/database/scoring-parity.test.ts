import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import patternCases from "../../packages/assessment-engine/test-cases/error-patterns.json";
import transitionCases from "../../packages/assessment-engine/test-cases/mistake-transitions.json";
import evidenceCases from "../../packages/assessment-engine/test-cases/outcome-evidence.json";
import selectionCases from "../../packages/assessment-engine/test-cases/review-selection.json";
import scoringCases from "../../packages/assessment-engine/test-cases/scoring.json";
import { fakeUnit } from "./fake-content";
import { addAccounts, ana, formId, learnerApi } from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

let database: TestDatabase;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(() => database.exec("begin"));
afterEach(() => database.exec("rollback"));

const one = async (sql: string, parameters: unknown[]) =>
  (await database.query<Record<string, unknown>>(sql, parameters)).rows[0];
type Key = (typeof scoringCases)[number]["key"] | (typeof patternCases)[number]["item"]["key"];
const accepted = (key: Key) =>
  "acceptedAnswers" in key && key.acceptedAnswers ? key.acceptedAnswers : [key.correctOption];

it.each(scoringCases)("ASM-16: scores like TypeScript: $name", async ({ key, response, expected }) => {
  expect(
    await one(
      `select status, is_correct as "isCorrect", awarded_points as "awardedPoints",
         $3::int as "maxPoints"
       from private.score_response($1, $2::text[], $3::int, $4)`,
      [key.type, accepted(key), key.maxPoints, response],
    ),
  ).toEqual(expected);
});

describe("MIE-14: mistakes", () => {
  const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : value);

  it.each(["UTC", "America/New_York"])("move between stages like TypeScript in %s", async (zone) => {
    await database.exec(`set local timezone = '${zone}'`);
    // Six days later, every interval crosses the start of daylight saving time in New York.
    const shift = 6 * 24 * 60 * 60 * 1000;
    const shifted = (value: string | null) =>
      value === null ? null : new Date(new Date(value).getTime() + shift).toISOString();
    for (const testCase of transitionCases) {
      const { state } = testCase;
      const current =
        state === null
          ? "null::private.mistake_state"
          : "row($2::int, $3::int, $4::timestamptz, $5::timestamptz, $6::timestamptz)::private.mistake_state";
      const values =
        state === null
          ? []
          : [
              state.stage,
              state.wrongCount,
              shifted(state.nextReviewAt),
              shifted(state.masteredAt),
              shifted(state.lastSeenAt),
            ];
      const call =
        testCase.event === "error"
          ? `private.record_error(${current}, $1::timestamptz)`
          : `private.apply_review(${current}, ${String(testCase.isCorrect)}, $1::timestamptz)`;
      const next = await one(`select * from ${call}`, [shifted(testCase.now), ...values]);
      expect(
        {
          stage: next?.stage,
          wrongCount: next?.wrong_count,
          nextReviewAt: iso(next?.next_review_at),
          masteredAt: iso(next?.mastered_at),
          lastSeenAt: iso(next?.last_seen_at),
        },
        testCase.name,
      ).toEqual({
        ...testCase.expected,
        nextReviewAt: shifted(testCase.expected.nextReviewAt),
        masteredAt: shifted(testCase.expected.masteredAt),
        lastSeenAt: shifted(testCase.expected.lastSeenAt),
      });
    }
  });

  it.each(selectionCases)("choose a review item like TypeScript: $name", async (testCase) => {
    const { pool, seenAt, openElsewhere, expected } = testCase;
    const row = await one(
      `select item_key as "itemKey", is_repeat as "isRepeat"
       from private.choose_review_item($1::text[], $2::jsonb, $3::text[])`,
      [pool, seenAt, openElsewhere],
    );
    expect(row ?? null).toEqual(expected);
  });

  it.each(patternCases)("map errors like TypeScript: $name", async ({ item, response, expected }) => {
    await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
      fakeUnit(),
    ]);
    // Published content refuses these edits, so the stored case is built with triggers off.
    await database.exec(`
      alter table public.items disable trigger protect_content;
      alter table public.item_versions disable trigger protect_content;
      alter table private.item_keys disable trigger protect_content;
      alter table private.item_error_map disable trigger protect_content;`);
    const target = await one(
      `select v.id, v.item_id from public.item_versions v join public.items i on i.id = v.item_id
       where i.item_key = 'STOA-P1-U001-S01-QST-001'`,
      [],
    );
    await database.query("update public.items set domain = $1 where id = $2", [
      item.domain,
      target?.item_id,
    ]);
    await database.query("update public.item_versions set response_type = $1 where id = $2", [
      item.key.type,
      target?.id,
    ]);
    await database.query("update private.item_keys set accepted_answers = $1 where item_version_id = $2", [
      accepted(item.key),
      target?.id,
    ]);
    await database.query("delete from private.item_error_map where item_version_id = $1", [target?.id]);
    for (const wrong of Object.keys(item.errorMap)) {
      await database.query(
        `insert into private.item_error_map (item_version_id, response_value, pattern_id)
         select $1, $2, id from public.error_patterns`,
        [target?.id, wrong],
      );
    }
    const row = await one(
      `select p.concept_key as "conceptKey", p.error_code as "errorCode"
       from public.error_patterns p where p.id = private.find_error_pattern($1, $2)`,
      [target?.id, response],
    );
    expect(row ?? null).toEqual(expected);
  });
});

it.each(evidenceCases)("ASM-16: reports outcomes like TypeScript: $name", async (testCase) => {
  await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
    fakeUnit(),
  ]);
  await database.exec(`
    insert into public.learning_outcomes (outcome_key, phase, domain, description, version, status)
    values ('LO-P1-SPK-02', 1, 'SPK', 'Fake', 1, 'published')`);
  await addAccounts(database);
  const learner = learnerApi(database, ana);
  await learner.onboard();
  const attempt = await one(
    `insert into public.assessment_attempts
       (user_id, form_id, status, policy_version, completed_at, raw_score, max_score, evidence_completeness)
     values ($1, $2, 'completed', 'fake', now(), 0, 0, 0) returning id`,
    [ana, await formId(database, "ASM-P1-U001-UNIT-A")],
  );
  for (const [index, response] of testCase.responses.entries()) {
    await database.query(
      `insert into public.assessment_responses (user_id, attempt_id, item_version_id, outcome_id,
         response_status, is_correct, awarded_points, max_points)
       select $1, $2, (select id from public.item_versions order by id offset $3 limit 1), id,
         $4, case when $4 = 'answered' then $5::int > 0 end, $5::int, $6::int
       from public.learning_outcomes where outcome_key = $7`,
      [ana, attempt?.id, index, response.status, response.awardedPoints, response.maxPoints, response.outcomeKey],
    );
  }
  const rows = await learner.read<{ outcomeKey: string }>(`
    select outcome_key as "outcomeKey", status, awarded_points as "awardedPoints",
      max_points as "maxPoints", omitted, invalid, not_scorable as "notScorable"
    from public.outcome_evidence`);
  expect(testCase.outcomeKeys.map((key) => rows.find((row) => row.outcomeKey === key))).toEqual(
    testCase.expected,
  );
});
