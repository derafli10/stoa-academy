import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { connect } from "./postgres";

const migrationsDirectory = new URL("../../supabase/migrations/", import.meta.url);

/** The part of PGlite that tests use. A real Postgres connection offers the same. */
export interface TestDatabase {
  query<Row = Record<string, unknown>>(
    sql: string,
    parameters?: unknown[],
  ): Promise<{ rows: Row[] }>;
  exec(sql: string): Promise<unknown>;
  close(): Promise<void>;
}

/**
 * Minimal stand-in for the parts of Supabase that migrations rely on.
 * It includes Supabase's automatic grants so tests prove that we remove them.
 * It does not replace the final check against a real Supabase stack.
 */
const supabaseStandIn = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  grant usage on schema public to anon, authenticated, service_role;

  alter default privileges for role postgres in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public
    grant all on sequences to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public
    grant all on functions to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key,
    raw_user_meta_data jsonb not null default '{}',
    created_at timestamptz,
    last_sign_in_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key,
    name text not null unique,
    public boolean default false,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    metadata jsonb
  );
  alter table storage.buckets enable row level security;
  alter table storage.objects enable row level security;
  grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
`;

export type DatabaseRole = "anon" | "authenticated" | "service_role";
export type Caller = Readonly<{ role: DatabaseRole; userId?: string; claims?: object }>;

/**
 * Uses PGlite by default. With TEST_DATABASE_URL it uses a local Supabase stack,
 * where `supabase start` has already applied the migrations.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const url = process.env.TEST_DATABASE_URL;
  if (url) return connect(url);

  const database = await PGlite.create();
  await database.exec(supabaseStandIn);
  const files = (await readdir(migrationsDirectory)).filter((name) => name.endsWith(".sql"));
  for (const file of files.sort()) {
    await database.exec(await readFile(new URL(file, migrationsDirectory), "utf8"));
  }
  return database;
}

/** Runs one statement as an API role. A failed statement leaves the test transaction usable. */
export async function queryAs<Row>(
  database: TestDatabase,
  caller: Caller,
  sql: string,
  parameters: unknown[] = [],
): Promise<Row[]> {
  const claims = { ...caller.claims, role: caller.role, sub: caller.userId };
  await database.exec("savepoint api_call");
  try {
    await database.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(claims),
    ]);
    await database.exec(`set local role ${caller.role}`);
    const result = await database.query<Row>(sql, parameters);
    await database.exec("reset role; release savepoint api_call");
    return result.rows;
  } catch (error) {
    await database.exec("rollback to savepoint api_call");
    throw error;
  }
}
