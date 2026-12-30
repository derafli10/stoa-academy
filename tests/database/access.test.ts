import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, queryAs, type TestDatabase } from "./test-database";

let database: TestDatabase;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(() => database.exec("begin"));
afterEach(() => database.exec("rollback"));

const names = async (sql: string) =>
  (await database.query<{ name: string }>(sql)).rows.map((row) => row.name);

/** Functions that each role may call. Extend this list on purpose, never by accident. */
const callable = {
  anon: [] as string[],
  authenticated: [
    // Only says whether the caller's own attempts use a recording.
    "private.can_hear",
    // Only returns answers from the caller's own run.
    "private.run_answers",
    "public.get_dashboard",
    "public.get_session",
    ...["private", "public"].flatMap((schema) =>
    [
      "accept_policy",
      "complete_onboarding",
      "complete_session",
      "delete_my_account",
      "get_assessments",
      "get_attempt_result",
      "save_answer",
      "save_position",
      "set_consent",
      "start_attempt",
      "start_review",
      "start_session",
      "submit_activity",
      "submit_attempt",
      "submit_review",
      "start_writing_feedback",
      "finish_writing_feedback",
      "get_writing_feedback_status",
    ].map((name) => `${schema}.${name}`),
  ),
  ].sort(),
  service_role: [
    "private.erase_user",
    "private.publish_content",
    "private.purge_expired",
    "private.set_role",
    "public.erase_user",
    "public.publish_content",
    "public.purge_expired",
    "public.set_role",
  ],
};

describe("every object in public and private", () => {
  it("has tables to check", async () => {
    const tables = await names(
      "select tablename as name from pg_tables where schemaname = 'private' order by 1",
    );
    expect(tables).toEqual([
      "app_settings",
      "audit_log",
      "erasure_log",
      "item_error_map",
      "item_keys",
      "processed_requests",
      "published_versions",
      "stimulus_transcripts",
      "user_roles",
      "writing_feedback_requests",
    ]);
  });

  it("RLS-01: has row level security on every table", async () => {
    expect(
      await names(`
        select c.oid::regclass::text as name
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname in ('public', 'private') and c.relkind in ('r', 'p')
          and not c.relrowsecurity`),
    ).toEqual([]);
  });

  it.each(["anon", "authenticated", "service_role"] as const)(
    "RLS-07: gives %s no privileges on private tables",
    async (role) => {
      expect(
        await names(`
          select c.oid::regclass::text as name
          from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'private' and c.relkind in ('r', 'p', 'v')
            and has_table_privilege('${role}', c.oid,
              'select, insert, update, delete, truncate, references, trigger')`),
      ).toEqual([]);
    },
  );

  it.each(["anon", "authenticated", "service_role"] as const)(
    "RLS-02, RLS-10: lets %s call only approved functions",
    async (role) => {
      expect(
        await names(`
          select n.nspname || '.' || p.proname as name
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'private')
            and has_function_privilege('${role}', p.oid, 'execute')
          order by 1`).then((found) => found.sort()),
      ).toEqual(callable[role]);
    },
  );

  it("RLS-14: keeps security definer functions private with an empty search_path", async () => {
    const definers = (
      await database.query<{ schema: string; config: string[] | null }>(`
        select n.nspname as schema, p.proconfig as config
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private') and p.prosecdef`)
    ).rows;
    expect(definers.length).toBeGreaterThan(0);
    for (const definer of definers) {
      expect(definer).toEqual({ schema: "private", config: ['search_path=""'] });
    }
  });
});

describe("tables in public", () => {
  it.each(["anon", "service_role"] as const)("give %s no direct privileges", async (role) => {
    expect(
      await names(`
        select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
          and has_table_privilege('${role}', c.oid,
            'select, insert, update, delete, truncate, references, trigger')`),
    ).toEqual([]);
  });

  it("are read-only for learners", async () => {
    expect(
      await names(`
        select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
          and has_table_privilege('authenticated', c.oid,
            'insert, update, delete, truncate, references, trigger')`),
    ).toEqual([]);
  });

  it("index every foreign key", async () => {
    expect(
      await names(`
        select c.conrelid::regclass::text || '.' || c.conname as name
        from pg_constraint c join pg_namespace n on n.oid = c.connamespace
        where c.contype = 'f' and n.nspname in ('public', 'private')
          and not exists (
            select 1 from pg_index i
            where i.indrelid = c.conrelid
              and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)`),
    ).toEqual([]);
  });
});

describe("the private schema", () => {
  it("is closed to anonymous callers", async () => {
    await expect(
      queryAs(database, { role: "anon" }, "select * from private.app_settings"),
    ).rejects.toThrow("permission denied for schema private");
  });
});

describe("objects created by later migrations", () => {
  it.each(["anon", "authenticated", "service_role"] as const)(
    "are not opened to %s automatically",
    async (role) => {
      await database.exec(`
        create table public.later_table (id bigint generated always as identity);
        create function public.later_function() returns int language sql as 'select 1';
        create function private.later_function() returns int language sql as 'select 1';`);
      const { rows } = await database.query(`
        select
          has_table_privilege('${role}', 'public.later_table',
            'select, insert, update, delete, truncate, references, trigger') as in_table,
          has_sequence_privilege('${role}', 'public.later_table_id_seq',
            'usage, select, update') as in_sequence,
          has_function_privilege('${role}', 'public.later_function()', 'execute') as in_public,
          has_function_privilege('${role}', 'private.later_function()', 'execute') as in_private`);
      expect(rows).toEqual([
        { in_table: false, in_sequence: false, in_public: false, in_private: false },
      ]);
    },
  );
});
