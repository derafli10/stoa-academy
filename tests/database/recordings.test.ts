import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit, withRecordings } from "./fake-content";
import { addAccounts, ana, budi, formId, itemId, learnerApi, type LearnerApi } from "./learner-api";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

const fileA = { name: "FAKE-FORM-AUDIO-A/v1.mp3" };
const fileB = { name: "FAKE-FORM-AUDIO-B/v1.mp3" };

let database: TestDatabase;
let learner: LearnerApi;
let other: LearnerApi;

beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  await database.exec("begin");
  await addAccounts(database);
  await queryAs(database, { role: "service_role" }, "select public.publish_content($1)", [
    withRecordings(fakeUnit()),
  ]);
  for (const { name } of [fileA, fileB]) {
    await database.query("insert into storage.objects (bucket_id, name) values ('listening', $1)", [
      name,
    ]);
  }
  learner = learnerApi(database, ana);
  other = learnerApi(database, budi);
  await learner.onboard();
  await other.onboard();
});
afterEach(() => database.exec("rollback"));

const start = async (letter = "A") =>
  learner.call<{ attemptId: string }>(
    "start_attempt",
    await formId(database, `ASM-P1-U001-UNIT-${letter}`),
  );
const files = (api = learner) =>
  api.read<{ name: string }>("select name from storage.objects order by name");

describe("recordings", () => {
  it("are kept in a private bucket for small MP3 files", async () => {
    const { rows } = await database.query(
      "select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'listening'",
    );
    expect(rows).toEqual([
      { public: false, file_size_limit: 1048576, allowed_mime_types: ["audio/mpeg"] },
    ]);
  });

  it("are hidden before the learner starts the form", async () => {
    expect(await files()).toEqual([]);
  });

  it("RLS-16: are readable for the started form only, also after submitting", async () => {
    const { attemptId } = await start();
    expect(await files()).toEqual([fileA]);
    await learner.submitAttempt(attemptId);
    expect(await files()).toEqual([fileA]);
  });

  it("are hidden from another learner and from visitors", async () => {
    await start();
    expect(await files(other)).toEqual([]);
    expect(
      await queryAs(database, { role: "anon" }, "select name from storage.objects"),
    ).toEqual([]);
  });

  it("are hidden when the attempt is invalid", async () => {
    const { attemptId } = await start();
    await database.query(
      "update public.assessment_attempts set status = 'invalid' where id = $1",
      [attemptId],
    );
    expect(await files()).toEqual([]);
  });

  it("do not open files in other buckets", async () => {
    await start();
    await database.exec(`
      insert into storage.buckets (id, name) values ('other', 'other');
      update storage.objects set bucket_id = 'other' where bucket_id = 'listening';`);
    expect(await files()).toEqual([]);
  });

  it("RLS-17: cannot be added, changed or deleted by learners", async () => {
    await start();
    await expect(
      learner.read("insert into storage.objects (bucket_id, name) values ('listening', 'x.mp3')"),
    ).rejects.toThrow(/row-level security/);
    expect(await learner.read("update storage.objects set name = 'x' returning name")).toEqual([]);
    // Supabase itself also refuses this with an error.
    await learner.read("delete from storage.objects").catch(() => undefined);
    expect(await files()).toEqual([fileA]);
  });

  it("make Listening count in the score", async () => {
    const { attemptId } = await start();
    const listening = await itemId(database, "ASM-P1-U001-UNIT-A-LIS-001");
    await learner.call("save_answer", attemptId, listening, "b");
    expect(await learner.submitAttempt(attemptId)).toMatchObject({ rawScore: 1, maxScore: 2 });
  });
});
