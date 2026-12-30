import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit } from "./fake-content";
import {
  addAccounts,
  ana,
  budi,
  itemId,
  learnerApi,
  sessionId,
  type Json,
  type LearnerApi,
} from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const consent = "fake-1";
let database: TestDatabase;
let learner: LearnerApi;
let other: LearnerApi;
let run: string;
let writing: number;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  await database.exec("begin");
  await addAccounts(database);
  await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
    JSON.stringify(fakeUnit()),
  ]);
  await setting("ai_feedback_enabled", 1);
  learner = learnerApi(database, ana);
  other = learnerApi(database, budi);
  for (const api of [learner, other]) await api.onboard();
  run = await openRun(learner);
  writing = await itemId(database, "STOA-P1-U001-S01-WRT-001");
});
afterEach(() => database.exec("rollback"));

const setting = (key: string, value: number) =>
  database.query("update private.app_settings set value = $2 where key = $1", [key, value]);
const openRun = async (api: LearnerApi) =>
  api.call<string>("start_session", await sessionId(database, "STOA-P1-U001-S01"));
const agree = (api: LearnerApi) => api.call("set_consent", "ai_feedback", true, consent);
const start = (api: LearnerApi, runId = run, item = writing) =>
  api.call<Json & { feedbackId: string }>(
    "start_writing_feedback", runId, item, consent, "fake", "fake/model", "fake-prompt",
  );
const finish = (api: LearnerApi, id: string, failure: string | null = null) =>
  api.call("finish_writing_feedback", id, failure);
const status = (api: LearnerApi) => api.call("get_writing_feedback_status", consent);
const records = async () =>
  (await database.query("select * from private.writing_feedback_requests")).rows;
/** Adds finished requests from the past without going through the quota. */
const addPast = (userId: string, count: number, age: string) =>
  database.query(
    `insert into private.writing_feedback_requests
       (user_id, item_version_id, rubric_id, status, provider, model, prompt_version, started_at)
     select $1, v.id, v.rubric_id, 'delivered', 'fake', 'fake', 'fake', now() - $4::interval
     from public.item_versions v, generate_series(1, $2) where v.id = $3`,
    [userId, count, writing, age],
  );

describe("start_writing_feedback", () => {
  it("returns the task and criteria, and records no text", async () => {
    await agree(learner);
    const started = await start(learner);
    expect(started).toEqual({
      feedbackId: expect.any(String) as string,
      task: "Write about a zorp.",
      criteria: expect.any(Array) as unknown[],
      remaining: 2,
    });
    expect(await records()).toMatchObject([
      { user_id: ana, item_version_id: writing, status: "started", provider: "fake" },
    ]);
  });

  it("is refused while the feature is off, which is the default", async () => {
    await agree(learner);
    await setting("ai_feedback_enabled", 0);
    await expect(start(learner)).rejects.toThrow("feedback is off");
  });

  it("is refused without consent, after withdrawal, and for consent to an older text", async () => {
    await expect(start(learner)).rejects.toThrow("consent is required");
    await learner.call("set_consent", "ai_feedback", true, "fake-0");
    await expect(start(learner)).rejects.toThrow("consent is required");
    await agree(learner);
    await learner.call("set_consent", "ai_feedback", false, consent);
    await expect(start(learner)).rejects.toThrow("consent is required");
    expect(await records()).toEqual([]);
  });

  it("is refused for another learner's run and for a question that is not writing", async () => {
    await agree(learner);
    await agree(other);
    await expect(start(other)).rejects.toThrow("session is not open");
    const quiz = await itemId(database, "STOA-P1-U001-S01-QST-001");
    await expect(start(learner, run, quiz)).rejects.toThrow("not a writing task of this session");
  });

  it("allows one request at a time, and forgets a request that never finished", async () => {
    await agree(learner);
    await start(learner);
    await expect(start(learner)).rejects.toThrow("feedback is already running");
    await database.exec(
      "update private.writing_feedback_requests set started_at = now() - interval '2 minutes'",
    );
    await expect(start(learner)).resolves.toMatchObject({ remaining: 1 });
  });

  it("stops after three requests in 24 hours, and counts failures too", async () => {
    await agree(learner);
    await addPast(ana, 2, "23 hours");
    await addPast(ana, 5, "24 hours");
    const { feedbackId, remaining } = await start(learner);
    expect(remaining).toBe(0);
    await finish(learner, feedbackId, "timeout");
    await expect(start(learner)).rejects.toThrow("daily feedback limit is reached");
  });

  it("stops everyone when the whole project reaches its limit", async () => {
    await agree(learner);
    await setting("ai_evaluations_project_24h", 4);
    await addPast(budi, 4, "1 hour");
    await expect(start(learner)).rejects.toThrow("feedback is busy today");
  });
});

describe("finish_writing_feedback", () => {
  it("records success or a known failure once, for the owner only", async () => {
    await agree(learner);
    const { feedbackId } = await start(learner);
    await expect(finish(other, feedbackId)).rejects.toThrow("feedback request is not open");
    await expect(finish(learner, feedbackId, "my own words")).rejects.toThrow("failure_code");
    await finish(learner, feedbackId, "timeout");
    expect(await records()).toMatchObject([{ status: "failed", failure_code: "timeout" }]);
    await expect(finish(learner, feedbackId)).rejects.toThrow("feedback request is not open");
  });
});

describe("get_writing_feedback_status", () => {
  it("shows consent and what is left", async () => {
    expect(await status(learner)).toEqual({ enabled: true, consented: false, remaining: 3 });
    await agree(learner);
    await start(learner);
    expect(await status(learner)).toEqual({ enabled: true, consented: true, remaining: 2 });
    expect(await status(other)).toEqual({ enabled: true, consented: false, remaining: 3 });
    await setting("ai_feedback_enabled", 0);
    expect(await status(learner)).toMatchObject({ enabled: false });
  });
});

describe("the technical records", () => {
  it("are deleted after 30 days and with the account", async () => {
    await addPast(ana, 1, "29 days 23 hours");
    await addPast(ana, 1, "30 days");
    await addPast(budi, 1, "1 hour");
    const [purged] = await queryAs<{ result: Json }>(
      database,
      { role: "service_role" },
      "select public.purge_expired() as result",
    );
    expect(purged?.result).toMatchObject({ feedbackRequests: 1 });
    await learner.call("delete_my_account");
    expect(await records()).toMatchObject([{ user_id: budi }]);
  });
});
