import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, queryAs, type Caller, type TestDatabase } from "./test-database";

const staff = "00000000-0000-4000-8000-00000000000a";
const learner = "00000000-0000-4000-8000-00000000000b";
const server: Caller = { role: "service_role" };

let database: TestDatabase;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  await database.exec("begin");
  await database.query("insert into auth.users (id) values ($1), ($2)", [staff, learner]);
});
afterEach(() => database.exec("rollback"));

const setRole = (caller: Caller, userId: string, role: string, enabled: boolean, actor?: string) =>
  queryAs(database, caller, "select public.set_role($1, $2, $3, $4)", [
    userId,
    role,
    enabled,
    actor ?? null,
  ]);

async function hasRole(userId: string | undefined, role: string, claims: object = {}) {
  await database.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ ...claims, sub: userId }),
  ]);
  const { rows } = await database.query<{ allowed: boolean }>(
    "select private.has_role($1) as allowed",
    [role],
  );
  return rows[0]?.allowed;
}

const auditRows = async () =>
  (
    await database.query(
      "select actor_id, subject_user_id, action, details from private.audit_log order by id",
    )
  ).rows;

describe("roles", () => {
  it("treats a new account as a learner without extra roles", async () => {
    expect(await hasRole(learner, "admin")).toBe(false);
    expect(await hasRole(learner, "calibration_rater")).toBe(false);
  });

  it("returns false, not null, for a caller who is not signed in", async () => {
    expect(await hasRole(undefined, "admin")).toBe(false);
  });

  it("lets the server grant a role to one user only", async () => {
    await setRole(server, staff, "admin", true);
    expect(await hasRole(staff, "admin")).toBe(true);
    expect(await hasRole(staff, "calibration_rater")).toBe(false);
    expect(await hasRole(learner, "admin")).toBe(false);
  });

  it("removes a role from the named user only", async () => {
    await setRole(server, staff, "admin", true);
    await setRole(server, learner, "admin", true);
    await setRole(server, learner, "admin", false);
    expect(await hasRole(learner, "admin")).toBe(false);
    expect(await hasRole(staff, "admin")).toBe(true);
  });

  it("RLS-12: applies a removed role on the next call with the same token", async () => {
    await setRole(server, staff, "admin", true);
    const token = { app_metadata: { role: "admin" } };
    expect(await hasRole(staff, "admin", token)).toBe(true);
    await setRole(server, staff, "admin", false);
    expect(await hasRole(staff, "admin", token)).toBe(false);
  });

  it("RLS-13: ignores roles that a user writes into their own metadata", async () => {
    await database.query("update auth.users set raw_user_meta_data = $1 where id = $2", [
      { role: "admin" },
      learner,
    ]);
    expect(await hasRole(learner, "admin", { user_metadata: { role: "admin" } })).toBe(false);
  });

  it.each(["anon", "authenticated"] as const)(
    "RLS-10: refuses set_role from %s",
    async (role) => {
      await expect(
        setRole({ role, userId: learner }, learner, "admin", true),
      ).rejects.toThrow("permission denied for function set_role");
      expect(await hasRole(learner, "admin")).toBe(false);
    },
  );

  it("rejects an unknown role", async () => {
    await expect(setRole(server, staff, "owner", true)).rejects.toThrow("user_roles_role_check");
  });

  it("rejects a missing on or off value", async () => {
    await expect(
      queryAs(database, server, "select public.set_role($1, 'admin', null, null)", [staff]),
    ).rejects.toThrow("enabled is required");
  });

  it("rejects an account that does not exist", async () => {
    await expect(
      setRole(server, "00000000-0000-4000-8000-0000000000ff", "admin", true),
    ).rejects.toThrow("foreign key");
  });
});

describe("audit log", () => {
  it("records who changed which role", async () => {
    await setRole(server, learner, "calibration_rater", true, staff);
    await setRole(server, learner, "calibration_rater", false, staff);
    expect(await auditRows()).toEqual([
      {
        actor_id: staff,
        subject_user_id: learner,
        action: "role.granted",
        details: { role: "calibration_rater" },
      },
      {
        actor_id: staff,
        subject_user_id: learner,
        action: "role.revoked",
        details: { role: "calibration_rater" },
      },
    ]);
  });

  it("records nothing when a call changes nothing", async () => {
    await setRole(server, learner, "admin", false);
    await setRole(server, staff, "admin", true);
    await setRole(server, staff, "admin", true);
    expect(await auditRows()).toHaveLength(1);
  });

  it("cannot be edited, even by the table owner", async () => {
    await setRole(server, staff, "admin", true);
    await expect(
      database.query("update private.audit_log set action = 'nothing.happened'"),
    ).rejects.toThrow("audit log entries cannot be changed");
  });

  it.each(["actor_id", "subject_user_id"])("cannot be pinned on someone else via %s", async (column) => {
    await setRole(server, staff, "admin", true, staff);
    await expect(
      database.query(`update private.audit_log set ${column} = $1`, [learner]),
    ).rejects.toThrow("audit log entries cannot be changed");
  });

  it("cannot be deleted before the retention period ends", async () => {
    await setRole(server, staff, "admin", true);
    await expect(database.query("delete from private.audit_log")).rejects.toThrow(
      "audit log entries cannot be deleted yet",
    );
  });

  it("cannot be truncated", async () => {
    await expect(database.query("truncate private.audit_log")).rejects.toThrow(
      "audit log cannot be truncated",
    );
  });

  it("allows deletion after one year", async () => {
    await database.exec(`
      insert into private.audit_log (action, created_at)
      values ('old.entry', now() - interval '366 days')`);
    await database.query("delete from private.audit_log");
    expect(await auditRows()).toEqual([]);
  });

  it("keeps the entry but forgets the person when an account is deleted", async () => {
    await setRole(server, learner, "calibration_rater", true, staff);
    await database.query("delete from auth.users where id in ($1, $2)", [staff, learner]);
    expect(await auditRows()).toEqual([
      {
        actor_id: null,
        subject_user_id: null,
        action: "role.granted",
        details: { role: "calibration_rater" },
      },
    ]);
    expect((await database.query("select * from private.user_roles")).rows).toEqual([]);
  });
});

describe("settings", () => {
  it.each([
    ["ai_evaluations_per_user_24h", 3],
    ["ai_feedback_enabled", 0],
    ["audit_retention_days", 365],
    ["feedback_record_days", 30],
    ["form_b_interval_days", 3],
    ["idempotency_retention_days", 7],
    ["writing_retention_days", 30],
  ])("starts %s at %i", async (key, value) => {
    const { rows } = await database.query("select private.setting_int($1) as value", [key]);
    expect(rows).toEqual([{ value }]);
  });

  it("keeps the project AI limit below the provider's 50 requests per day", async () => {
    const { rows } = await database.query<{ value: number }>(
      "select private.setting_int('ai_evaluations_project_24h') as value",
    );
    expect(rows[0]?.value).toBeLessThan(50);
  });

  it("fails loudly for an unknown setting", async () => {
    await expect(
      database.query("select private.setting_int('no_such_setting')"),
    ).rejects.toThrow("unknown setting: no_such_setting");
  });

  it.each([-1, null])("rejects the value %j", async (value) => {
    await expect(
      database.query(
        "update private.app_settings set value = $1 where key = 'audit_retention_days'",
        [value],
      ),
    ).rejects.toThrow(/violates/);
  });
});
