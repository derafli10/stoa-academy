import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addAccounts, ana, budi, learnerApi, type LearnerApi } from "./learner-api";
import { createTestDatabase, queryAs, type Caller, type TestDatabase } from "./test-database";

const server: Caller = { role: "service_role" };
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
  learner = learnerApi(database, ana);
  other = learnerApi(database, budi);
});
afterEach(() => database.exec("rollback"));

const accounts = async () =>
  (
    await database.query<{ id: string }>(
      "select id from auth.users where id in ($1, $2) order by id",
      [ana, budi],
    )
  ).rows.map(({ id }) => id);
const erased = async () =>
  (
    await database.query<{ user_id: string }>(
      "select user_id from private.erasure_log where user_id in ($1, $2) and completed_at is not null",
      [ana, budi],
    )
  ).rows.map(({ user_id }) => user_id);

describe("delete_my_account", () => {
  it("PRV-10: removes only the caller and keeps one entry about it", async () => {
    await learner.onboard();
    await other.onboard();
    await learner.call("delete_my_account");
    expect(await accounts()).toEqual([budi]);
    expect(await erased()).toEqual([ana]);
    expect(await learner.read("select 1 from public.profiles")).toEqual([]);
    expect(await other.read("select 1 from public.profiles")).toHaveLength(1);
  });

  it("works before onboarding is finished", async () => {
    await learner.call("delete_my_account");
    expect(await accounts()).toEqual([budi]);
  });

  it("does nothing more when an old token is used again", async () => {
    await learner.onboard();
    await learner.call("delete_my_account");
    await learner.call("delete_my_account");
    expect(await erased()).toEqual([ana]);
    await expect(learner.onboard()).rejects.toThrow();
  });

  it("refuses a caller without an identity", async () => {
    await expect(
      queryAs(database, { role: "authenticated" }, "select public.delete_my_account()"),
    ).rejects.toThrow("sign-in is required");
  });

  it("clears the person from the audit log but keeps the entry", async () => {
    await queryAs(database, server, "select public.set_role($1, 'admin', true)", [ana]);
    await learner.call("delete_my_account");
    const { rows } = await database.query(
      "select subject_user_id from private.audit_log where action = 'role.granted' order by id desc limit 1",
    );
    expect(rows).toEqual([{ subject_user_id: null }]);
  });
});

describe("erase_user", () => {
  const erase = (id: string) =>
    queryAs<{ done: boolean }>(database, server, "select public.erase_user($1) as done", [id]);

  it("lets the server delete one account and says whether it existed", async () => {
    await learner.onboard();
    expect(await erase(ana)).toEqual([{ done: true }]);
    expect(await erase(ana)).toEqual([{ done: false }]);
    expect(await accounts()).toEqual([budi]);
  });

  it("deletes an account again after a backup brought it back", async () => {
    await erase(ana);
    await database.query("insert into auth.users (id) values ($1)", [ana]);
    expect(await erase(ana)).toEqual([{ done: true }]);
    expect(await accounts()).toEqual([budi]);
    expect(await erased()).toEqual([ana]);
  });
});

describe("PRV-09: purge_expired", () => {
  const purge = async () =>
    (
      await queryAs<{ result: Record<string, number> }>(
        database,
        server,
        "select public.purge_expired() as result",
      )
    )[0]?.result;
  const setAges = (id: string, created: string, signedIn: string | null) =>
    database.query(
      `update auth.users set created_at = now() - $2::interval,
         last_sign_in_at = now() - $3::interval where id = $1`,
      [id, created, signedIn],
    );
  const left = async (table: string) =>
    (await database.query(`select 1 from ${table} where user_id = $1`, [ana])).rows.length;

  it("deletes request results only after seven days", async () => {
    await learner.onboard();
    for (const age of ["6 days 23 hours", "7 days"]) {
      await database.query(
        `insert into private.processed_requests (user_id, request_id, operation, input_hash, created_at)
         values ($1, gen_random_uuid(), 'fake', 'fake', now() - $2::interval)`,
        [ana, age],
      );
    }
    expect(await purge()).toMatchObject({ requests: 1 });
    expect(await left("private.processed_requests")).toBe(1);
  });

  it("deletes audit entries only after one year", async () => {
    for (const age of ["364 days", "365 days"]) {
      await database.query(
        "insert into private.audit_log (action, created_at) values ('fake.entry', now() - $1::interval)",
        [age],
      );
    }
    expect(await purge()).toMatchObject({ auditEntries: 1 });
    const { rows } = await database.query(
      "select 1 from private.audit_log where action = 'fake.entry'",
    );
    expect(rows).toHaveLength(1);
  });

  it("forgets a deleted account only after 30 days, and never an unfinished deletion", async () => {
    const unfinished = "00000000-0000-4000-8000-0000000000c3";
    await database.query(
      `insert into private.erasure_log (user_id, requested_at, completed_at) values
         ($1, now() - interval '400 days', now() - interval '30 days'),
         ($2, now() - interval '400 days', now() - interval '29 days 23 hours'),
         ($3, now() - interval '400 days', null)`,
      [ana, budi, unfinished],
    );
    expect(await purge()).toMatchObject({ erasureEntries: 1 });
    const { rows } = await database.query("select user_id from private.erasure_log order by 1");
    expect(rows).toEqual([{ user_id: budi }, { user_id: unfinished }]);
  });

  it("deletes accounts that stopped before onboarding, and records it", async () => {
    await setAges(ana, "8 days", "7 days");
    await setAges(budi, "8 days", "6 days 23 hours");
    expect(await purge()).toMatchObject({ unfinishedAccounts: 1 });
    expect(await accounts()).toEqual([budi]);
    expect(await erased()).toEqual([ana]);
  });

  it("never deletes a learner, a person with a role, or an account of unknown age", async () => {
    await learner.onboard();
    await setAges(ana, "400 days", "400 days");
    await setAges(budi, "400 days", null);
    await queryAs(database, server, "select public.set_role($1, 'admin', true)", [budi]);
    expect(await purge()).toMatchObject({ unfinishedAccounts: 0 });
    await queryAs(database, server, "select public.set_role($1, 'admin', false)", [budi]);
    await database.query("update auth.users set created_at = null where id = $1", [budi]);
    expect(await purge()).toMatchObject({ unfinishedAccounts: 0 });
    expect(await accounts()).toEqual([ana, budi]);
  });
});
