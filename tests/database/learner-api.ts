import { randomUUID } from "node:crypto";
import { queryAs, type TestDatabase } from "./test-database";

export const ana = "00000000-0000-4000-8000-0000000000a1";
export const budi = "00000000-0000-4000-8000-0000000000b2";

export type Json = Record<string, unknown>;

/** Calls the public API the way a signed-in learner would. */
export function learnerApi(database: TestDatabase, userId: string) {
  const caller = { role: "authenticated", userId } as const;
  const read = <Row = Json>(sql: string, parameters: unknown[] = []) =>
    queryAs<Row>(database, caller, sql, parameters);
  const call = async <Result = Json>(name: string, ...parameters: unknown[]) => {
    const slots = parameters.map((_, index) => `$${index + 1}`).join(", ");
    const [row] = await read<{ result: Result }>(
      `select public.${name}(${slots}) as result`,
      parameters,
    );
    return row?.result as Result;
  };
  return {
    read,
    call,
    onboard: () => call("complete_onboarding", "Nama Palsu", "id", "Asia/Jakarta", true, "1.0"),
    submitActivity: (run: string, item: number, response: string | null, request = randomUUID()) =>
      call("submit_activity", request, run, item, response),
    submitAttempt: (attempt: string, request = randomUUID()) =>
      call("submit_attempt", request, attempt),
    submitReview: (review: string, response: string | null, request = randomUUID()) =>
      call("submit_review", request, review, response),
    completeSession: (run: string, note: string | null = null, request = randomUUID()) =>
      call("complete_session", request, run, note),
  };
}

export type LearnerApi = ReturnType<typeof learnerApi>;

export async function addAccounts(database: TestDatabase) {
  await database.query("insert into auth.users (id) values ($1), ($2)", [ana, budi]);
}

async function onlyId(database: TestDatabase, sql: string, parameter: string) {
  const { rows } = await database.query<{ id: number }>(sql, [parameter]);
  if (rows.length !== 1 || !rows[0]) throw new Error(`Expected one row for ${parameter}`);
  return rows[0].id;
}
export const sessionId = (database: TestDatabase, key: string) =>
  onlyId(database, "select id from public.sessions where session_key = $1", key);
export const formId = (database: TestDatabase, key: string) =>
  onlyId(
    database,
    "select id from public.assessment_forms where form_key = $1 and status = 'published'",
    key,
  );
export const itemId = (database: TestDatabase, key: string, version = 1) =>
  onlyId(
    database,
    `select v.id from public.item_versions v join public.items i on i.id = v.item_id
     where i.item_key = $1 and v.version = ${version}`,
    key,
  );
