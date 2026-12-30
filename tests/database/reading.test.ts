import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit, type FakeBundle } from "./fake-content";
import { addAccounts, ana, budi, itemId, learnerApi, sessionId, type LearnerApi } from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const quizKey = "STOA-P1-U001-S01-QST-001";
const readingKey = "STOA-P1-U001-S01-QST-002";

let database: TestDatabase;
let bundle: FakeBundle;
let learner: LearnerApi;
let other: LearnerApi;
const publish = (content: object = bundle) =>
  queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [content]);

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
  await learner.onboard();
  await other.onboard();
});
afterEach(() => database.exec("rollback"));

type Dashboard = {
  units: { unitCode: string; isOpen: boolean; status: string; sessions: { number: number; status: string }[] }[];
  reviews: { count: number; nextAt: string | null };
};
type Session = {
  sessionId: number;
  hasNext: boolean;
  payload: { title: string };
  items: { itemKey: string; itemVersionId: number; prompt: { stem: string }; passage: string | null }[];
  run: {
    id: string;
    status: string;
    lastBlockKey: string | null;
    reflection: string | null;
    answers: Record<string, unknown>[];
  } | null;
};
const dashboard = (api = learner) => api.call<Dashboard>("get_dashboard");
const session = (n = 1, api = learner) => api.call<Session | null>("get_session", "P1-U001", n);
const start = async (n = 1, api = learner) =>
  api.call<string>("start_session", await sessionId(database, `STOA-P1-U001-S0${n}`));
const statuses = async () => (await dashboard()).units[0]?.sessions.map(({ status }) => status);

describe("get_dashboard", () => {
  it("lists the units and sessions of the published path in order", async () => {
    const { units, reviews } = await dashboard();
    expect(units).toMatchObject([{ unitCode: "P1-U001", isOpen: true, status: "not_started" }]);
    expect(units[0]?.sessions.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5]);
    expect(units[0]?.sessions[0]).toMatchObject({ title: "Fake session", status: "not_started" });
    expect(reviews).toEqual({ count: 0, nextAt: null });
  });

  it("shows open and finished sessions, and an open repeat as in progress", async () => {
    await learner.completeSession(await start(2));
    await start(3);
    expect(await statuses()).toEqual([
      "not_started",
      "completed",
      "in_progress",
      "not_started",
      "not_started",
    ]);
    await start(2);
    expect((await statuses())?.[1]).toBe("in_progress");
  });

  it("counts mistakes that are waiting for review, with the nearest date", async () => {
    const run = await start();
    await learner.submitActivity(run, await itemId(database, quizKey), "a");
    const { reviews } = await dashboard();
    expect(reviews.count).toBe(1);
    expect(new Date(reviews.nextAt ?? 0).getTime()).toBeGreaterThan(Date.now());
    await database.exec(
      "update public.mistake_log set review_stage = 4, next_review_at = null, mastered_at = now()",
    );
    expect((await dashboard()).reviews).toEqual({ count: 0, nextAt: null });
  });

  it("keeps the next unit closed until its prerequisite is completed", async () => {
    await publish({
      units: [{ unitCode: "P1-U002", version: 1, phase: 1, title: "Next", summary: "" }],
    });
    await publish({
      paths: [
        {
          pathKey: "fake-academic",
          version: 2,
          route: "academic",
          title: "Fake path",
          units: [
            { unitCode: "P1-U001", order: 1, prerequisite: null },
            { unitCode: "P1-U002", order: 2, prerequisite: "P1-U001" },
          ],
        },
      ],
    });
    expect((await dashboard()).units.map(({ isOpen }) => isOpen)).toEqual([true, false]);
    await start();
    await database.exec(
      "update public.user_unit_progress set status = 'completed', completed_at = now()",
    );
    expect((await dashboard()).units.map(({ isOpen }) => isOpen)).toEqual([true, true]);
  });

  it("no longer lists a unit after its path is published without it", async () => {
    await start();
    await publish({
      paths: [
        { pathKey: "fake-academic", version: 2, route: "academic", title: "Fake path", units: [] },
      ],
    });
    expect((await dashboard()).units).toEqual([]);
    const [row] = await database
      .query<{ kept: number }>("select count(*)::int as kept from public.user_session_progress")
      .then(({ rows }) => rows);
    expect(row?.kept).toBe(1);
  });

  it("is empty before anything is published, not an error", async () => {
    await database.exec("alter table public.learning_paths disable trigger protect_content");
    await database.exec("update public.learning_paths set status = 'draft'");
    expect(await dashboard()).toEqual({ units: [], reviews: { count: 0, nextAt: null } });
  });

  it("shows nothing of another learner", async () => {
    await learner.submitActivity(await start(), await itemId(database, quizKey), "a");
    const seen = await dashboard(other);
    expect(seen.reviews.count).toBe(0);
    expect(seen.units[0]).toMatchObject({ status: "not_started" });
    expect(new Set(seen.units[0]?.sessions.map(({ status }) => status))).toEqual(
      new Set(["not_started"]),
    );
  });
});

describe("submit_activity", () => {
  it("says whether the answer was saved for review", async () => {
    const run = await start();
    const quiz = await itemId(database, quizKey);
    expect(await learner.submitActivity(run, quiz, "a")).toMatchObject({ isMistake: true });
    // Wrong, but without a known cause.
    expect(await learner.submitActivity(run, quiz, "c")).toMatchObject({ isMistake: false });
    expect(await learner.submitActivity(run, quiz, "b")).toMatchObject({ isMistake: false });
  });
});

describe("get_session", () => {
  it("returns the lesson and its questions without any answer", async () => {
    const found = await session();
    expect(found).toMatchObject({ payload: { title: "Fake session" }, run: null, hasNext: true });
    expect(found?.items.map(({ itemKey }) => itemKey)).toEqual([
      quizKey,
      readingKey,
      "STOA-P1-U001-S01-WRT-001",
    ]);
    expect(found?.items[1]).toMatchObject({ passage: "Zorps blip on Blursday." });
    expect(JSON.stringify(found)).not.toMatch(/SECRET|accepted/i);
    expect(await session(5)).toMatchObject({ hasNext: false });
  });

  it("returns null for a session that does not exist", async () => {
    expect(await session(9)).toBeNull();
    expect(await learner.call("get_session", "P1-U404", 1)).toBeNull();
  });

  it("resumes with the position and the latest answers explained", async () => {
    const run = await start();
    const quiz = await itemId(database, quizKey);
    await learner.submitActivity(run, quiz, "a");
    await learner.submitActivity(run, quiz, "b");
    await learner.call("save_position", run, "quiz");
    expect((await session())?.run).toEqual({
      id: run,
      status: "in_progress",
      lastBlockKey: "quiz",
      reflection: null,
      answers: [
        {
          itemVersionId: quiz,
          response: "b",
          isCorrect: true,
          tries: 2,
          correctAnswers: ["b"],
          rationale: "SECRET-RATIONALE",
        },
      ],
    });
  });

  it("shows the latest finished run, then the new one after a repeat", async () => {
    const first = await start(2);
    await learner.completeSession(first, "Catatan");
    expect((await session(2))?.run).toMatchObject({
      id: first,
      status: "completed",
      reflection: "Catatan",
    });
    const second = await start(2);
    expect((await session(2))?.run).toMatchObject({ id: second, status: "in_progress", answers: [] });
  });

  it("keeps an open run on its own version", async () => {
    await start();
    const quiz = bundle.items.find(({ itemKey }) => itemKey === quizKey);
    const lesson = bundle.sessions[0];
    if (!quiz || !lesson) throw new Error("Fake unit is incomplete");
    Object.assign(quiz, { version: 2, prompt: { ...quiz.prompt, stem: "New zorp" } });
    Object.assign(lesson, { version: 2, payload: { title: "New title", blocks: [] } });
    for (const link of lesson.items) if (link.itemKey === quizKey) link.version = 2;
    await publish();
    expect((await session())?.payload.title).toBe("Fake session");
    expect((await session())?.items[0]?.prompt.stem).not.toBe("New zorp");
    expect((await session(1, other))?.payload.title).toBe("New title");
    expect((await session(1, other))?.items[0]?.prompt.stem).toBe("New zorp");
  });

  it("never returns another learner's run or answers", async () => {
    const run = await start();
    await learner.submitActivity(run, await itemId(database, quizKey), "a");
    expect(await session(1, other)).toMatchObject({ run: null });
    expect(await queryAs(database, { role: "authenticated", userId: budi }, "select * from private.run_answers($1)", [run])).toEqual([]);
  });
});
