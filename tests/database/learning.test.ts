import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit, type FakeBundle } from "./fake-content";
import {
  addAccounts,
  ana,
  budi,
  itemId,
  learnerApi,
  sessionId,
  type LearnerApi,
} from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const quizKey = "STOA-P1-U001-S01-QST-001";
const readingKey = "STOA-P1-U001-S01-QST-002";

let database: TestDatabase;
let bundle: FakeBundle;
let learner: LearnerApi;
let other: LearnerApi;
const publish = () =>
  queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [bundle]);

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  bundle = fakeUnit();
  await database.exec("begin");
  await addAccounts(database);
  await publish();
  learner = learnerApi(database, ana);
  other = learnerApi(database, budi);
  await other.onboard();
});
afterEach(() => database.exec("rollback"));

describe("profile", () => {
  it("is created during onboarding on the published path", async () => {
    await learner.onboard();
    expect(
      await learner.read(`
        select user_id, display_name, ui_language, timezone, current_path_id is not null as on_path
        from public.profiles`),
    ).toEqual([
      {
        user_id: ana,
        display_name: "Nama Palsu",
        ui_language: "id",
        timezone: "Asia/Jakarta",
        on_path: true,
      },
    ]);
  });

  it.each([false, null])("is refused when age confirmation is %s", async (confirmed) => {
    await expect(
      learner.call("complete_onboarding", "Nama", "id", "UTC", confirmed, "1.0"),
    ).rejects.toThrow("age confirmation is required");
  });

  it("is required before learning", async () => {
    await expect(
      learner.call("start_session", await sessionId(database, "STOA-P1-U001-S01")),
    ).rejects.toThrow("onboarding is required");
  });

  it("records which terms were accepted, once per version", async () => {
    const accepted = () =>
      learner.read("select user_id, policy_version from public.policy_acceptances order by 2");
    await learner.onboard();
    await learner.onboard();
    expect(await accepted()).toEqual([{ user_id: ana, policy_version: "1.0" }]);
    await learner.call("complete_onboarding", null, "id", "UTC", true, "2.0");
    expect(await accepted()).toHaveLength(2);
  });

  it.each([null, "", " ", "v 1", "x".repeat(21)])("refuses the terms version %j", async (version) => {
    await expect(
      learner.call("complete_onboarding", "Nama", "id", "UTC", true, version),
    ).rejects.toThrow();
    expect(await learner.read("select 1 from public.profiles")).toEqual([]);
  });

  it("lets a learner accept new terms later, without changing the profile", async () => {
    await expect(learner.call("accept_policy", "2.0")).rejects.toThrow("onboarding is required");
    await learner.onboard();
    await learner.call("accept_policy", "2.0");
    await learner.call("accept_policy", "2.0");
    expect(
      await learner.read("select policy_version from public.policy_acceptances order by 1"),
    ).toEqual([{ policy_version: "1.0" }, { policy_version: "2.0" }]);
    expect(await learner.read("select display_name from public.profiles")).toEqual([
      { display_name: "Nama Palsu" },
    ]);
  });

  it.each([null, "", "v 1"])("does not record the later terms version %j", async (version) => {
    await learner.onboard();
    await expect(learner.call("accept_policy", version)).rejects.toThrow();
  });

  it("keeps the first onboarding when it is repeated", async () => {
    await learner.onboard();
    await learner.call("complete_onboarding", "Lain", "en", "UTC", true, "1.0");
    expect(await learner.read("select display_name from public.profiles")).toEqual([
      { display_name: "Nama Palsu" },
    ]);
  });

  it("lets a learner edit three columns of their own row", async () => {
    await learner.onboard();
    await learner.read(
      "update public.profiles set display_name = 'Baru', ui_language = 'en', timezone = 'UTC'",
    );
    expect(await learner.read("select display_name from public.profiles")).toEqual([
      { display_name: "Baru" },
    ]);
    expect(await other.read("select display_name from public.profiles")).toEqual([
      { display_name: "Nama Palsu" },
    ]);
  });

  it.each(["user_id", "current_path_id", "age_confirmed_at", "created_at"])(
    "RLS-05: does not let a learner edit %s",
    async (column) => {
      await learner.onboard();
      await expect(
        learner.read(`update public.profiles set ${column} = null`),
      ).rejects.toThrow("permission denied");
    },
  );

  it("rejects a time zone that does not exist", async () => {
    await learner.onboard();
    await expect(
      learner.read("update public.profiles set timezone = 'Mars/Base'"),
    ).rejects.toThrow("time zone");
  });
});

describe("consent", () => {
  beforeEach(() => learner.onboard());
  const active = () =>
    learner.read(
      "select purpose, policy_version from public.consents where withdrawn_at is null order by 1",
    );

  it("is absent until the learner gives it", async () => {
    expect(await active()).toEqual([]);
  });

  it("is kept separately for each purpose", async () => {
    await learner.call("set_consent", "ai_feedback", true, "v1");
    expect(await active()).toEqual([{ purpose: "ai_feedback", policy_version: "v1" }]);
  });

  it("can be withdrawn while its history stays", async () => {
    await learner.call("set_consent", "ai_feedback", true, "v1");
    await learner.call("set_consent", "ai_feedback", false, "v1");
    expect(await active()).toEqual([]);
    expect(await learner.read("select id from public.consents")).toHaveLength(1);
  });

  it("is withdrawn for one purpose only", async () => {
    await learner.call("set_consent", "ai_feedback", true, "v1");
    await learner.call("set_consent", "calibration", true, "v1");
    await learner.call("set_consent", "ai_feedback", false, "v1");
    expect(await active()).toEqual([{ purpose: "calibration", policy_version: "v1" }]);
  });

  it("replaces consent for an older policy", async () => {
    await learner.call("set_consent", "ai_feedback", true, "v1");
    await learner.call("set_consent", "ai_feedback", true, "v2");
    await learner.call("set_consent", "ai_feedback", true, "v2");
    expect(await active()).toEqual([{ purpose: "ai_feedback", policy_version: "v2" }]);
    expect(await learner.read("select id from public.consents")).toHaveLength(2);
  });

  it("rejects an unknown purpose and a missing choice", async () => {
    await expect(learner.call("set_consent", "marketing", true, "v1")).rejects.toThrow(
      "consents_purpose_check",
    );
    await expect(learner.call("set_consent", "ai_feedback", null, "v1")).rejects.toThrow(
      "granted is required",
    );
  });
});

describe("sessions", () => {
  let run: string;
  let quiz: number;
  let reading: number;
  const open = async (api = learner, key = "STOA-P1-U001-S01") =>
    api.call<string>("start_session", await sessionId(database, key));
  const runs = () =>
    learner.read("select run_no, status, last_block_key from public.user_session_progress order by 1");

  beforeEach(async () => {
    await learner.onboard();
    run = await open();
    quiz = await itemId(database, quizKey);
    reading = await itemId(database, readingKey);
  });

  it("ASM-01: resume at the saved activity with earlier answers", async () => {
    await learner.submitActivity(run, quiz, "b");
    await learner.call("save_position", run, "quiz");
    expect(await open()).toBe(run);
    expect(await runs()).toEqual([{ run_no: 1, status: "in_progress", last_block_key: "quiz" }]);
    expect(
      await learner.read("select response_value, is_correct from public.activity_responses"),
    ).toEqual([{ response_value: "b", is_correct: true }]);
  });

  it("mark the unit as in progress", async () => {
    expect(await learner.read("select status from public.user_unit_progress")).toEqual([
      { status: "in_progress" },
    ]);
  });

  it("return the explanation after an answer", async () => {
    expect(await learner.submitActivity(run, quiz, "a")).toMatchObject({
      isCorrect: false,
      awardedPoints: 0,
      maxPoints: 1,
      correctAnswers: ["b"],
      rationale: "SECRET-RATIONALE",
      tryNo: 1,
    });
    expect(await learner.submitActivity(run, quiz, "b")).toMatchObject({ isCorrect: true, tryNo: 2 });
  });

  it("ASM-04: return the saved result when a request is repeated", async () => {
    const request = randomUUID();
    const first = await learner.submitActivity(run, quiz, "a", request);
    expect(await learner.submitActivity(run, quiz, "a", request)).toEqual(first);
    expect(await learner.read("select id from public.activity_responses")).toHaveLength(1);
    expect(await learner.read("select wrong_count from public.mistake_log")).toEqual([
      { wrong_count: 1 },
    ]);
  });

  it("ASM-05: reject a request ID with different input", async () => {
    const request = randomUUID();
    await learner.submitActivity(run, quiz, "a", request);
    await expect(learner.submitActivity(run, quiz, "b", request)).rejects.toThrow(
      "request ID was already used",
    );
    await expect(learner.completeSession(run, null, request)).rejects.toThrow(
      "request ID was already used",
    );
  });

  it("let two learners use the same request ID", async () => {
    const request = randomUUID();
    await learner.submitActivity(run, quiz, "a", request);
    const otherRun = await open(other);
    const first = await other.submitActivity(otherRun, quiz, "b", request);
    expect(first).toMatchObject({ isCorrect: true });
    expect(await other.submitActivity(otherRun, quiz, "b", request)).toEqual(first);
  });

  it("require a request ID", async () => {
    await expect(learner.call("submit_activity", null, run, quiz, "a")).rejects.toThrow(
      "request ID is required",
    );
  });

  it("ASM-08: reject an item from elsewhere", async () => {
    for (const key of ["ASM-P1-U001-UNIT-A-GRA-001", "REV-P1-U001-GRA-001"]) {
      await expect(
        learner.submitActivity(run, await itemId(database, key), "a"),
      ).rejects.toThrow("item does not belong to this session");
    }
  });

  it.each([null, "", "  "])("reject the empty answer %j", async (response) => {
    await expect(learner.submitActivity(run, quiz, response)).rejects.toThrow("answer is required");
  });

  it("limit the length of an answer", async () => {
    await expect(learner.submitActivity(run, quiz, "x".repeat(201))).rejects.toThrow("too long");
  });

  it("do not score writing as an activity", async () => {
    await expect(
      learner.submitActivity(run, await itemId(database, "STOA-P1-U001-S01-WRT-001"), "text"),
    ).rejects.toThrow("writing is not scored here");
  });

  it("complete only after every required question is answered", async () => {
    await learner.submitActivity(run, quiz, "a");
    await expect(learner.completeSession(run)).rejects.toThrow("required activities are missing");
    await learner.submitActivity(run, reading, "a");
    await learner.completeSession(run, "Catatan palsu");
    expect(
      await learner.read("select status, reflection_note from public.user_session_progress"),
    ).toEqual([{ status: "completed", reflection_note: "Catatan palsu" }]);
  });

  it("stay closed after completion and start again as a new run", async () => {
    await learner.submitActivity(run, quiz, "b");
    await learner.submitActivity(run, reading, "b");
    await learner.completeSession(run);
    await expect(learner.submitActivity(run, quiz, "a")).rejects.toThrow("session is not open");
    await expect(learner.call("save_position", run, "quiz")).rejects.toThrow("session is not open");
    expect(await open()).not.toBe(run);
    expect(await runs()).toMatchObject([
      { run_no: 1, status: "completed" },
      { run_no: 2, status: "in_progress" },
    ]);
  });

  it("limit the reflection to 280 characters", async () => {
    await learner.submitActivity(run, quiz, "b");
    await learner.submitActivity(run, reading, "b");
    await expect(learner.completeSession(run, "x".repeat(281))).rejects.toThrow("reflection_note");
  });

  it("ASM-02: finish on the version they started with", async () => {
    const newQuiz = bundle.items.find(({ itemKey }) => itemKey === quizKey);
    const lesson = bundle.sessions[0];
    if (!newQuiz || !lesson) throw new Error("Fake unit is incomplete");
    Object.assign(newQuiz, { version: 2, prompt: { ...newQuiz.prompt, stem: "New zorp ___" } });
    lesson.version = 2;
    for (const link of lesson.items) if (link.itemKey === quizKey) link.version = 2;
    await publish();

    expect(await open()).toBe(run);
    expect(await learner.submitActivity(run, quiz, "b")).toMatchObject({ isCorrect: true });
    const versions = "select version from public.item_versions where item_id = (select item_id from public.item_versions where id = $1) order by 1";
    expect(await learner.read(versions, [quiz])).toEqual([{ version: 1 }, { version: 2 }]);
    expect(await other.read("select 1 from public.item_versions where id = $1", [quiz])).toEqual([]);
    expect(await learner.read("select version from public.session_versions where version = 1")).toHaveLength(5);
    expect(await other.read("select version from public.session_versions where version = 1")).toHaveLength(4);
  });

  it("RLS-09: do not reveal unused versions to a learner with an open run", async () => {
    await database.exec(`
      insert into public.session_versions (session_id, version, status, payload)
      select id, 2, 'draft', '{}' from public.sessions`);
    expect(
      await learner.read("select 1 from public.session_versions where status = 'draft'"),
    ).toEqual([]);
  });

  it("RLS-06: refuse another learner's run", async () => {
    await expect(other.submitActivity(run, quiz, "a")).rejects.toThrow("session is not open");
    await expect(other.call("save_position", run, "quiz")).rejects.toThrow("session is not open");
    await expect(other.completeSession(run)).rejects.toThrow("session is not open");
  });

  it("refuse a unit whose prerequisite is not completed", async () => {
    bundle.units.push({ unitCode: "P1-U002", version: 1, phase: 1, title: "Next", summary: "" });
    const path = bundle.paths[0];
    if (!path) throw new Error("Fake unit is incomplete");
    path.version = 2;
    path.units.push({ unitCode: "P1-U002", order: 2, prerequisite: "P1-U001" });
    bundle.sessions.push({ sessionKey: "STOA-P1-U002-S01", version: 1, payload: {}, items: [] });
    await publish();
    await expect(open(learner, "STOA-P1-U002-S01")).rejects.toThrow("unit is locked");
    await database.exec("update public.user_unit_progress set status = 'completed', completed_at = now()");
    expect(await open(learner, "STOA-P1-U002-S01")).toEqual(expect.any(String));
  });
});
