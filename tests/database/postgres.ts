import pg from "pg";
import type { TestDatabase } from "./test-database";

const localHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Tests write and delete data, so they may only touch a database on this machine. */
export function assertLocal(url: string) {
  const { hostname } = new URL(url);
  if (!localHosts.has(hostname)) {
    throw new Error(`Refusing to run tests against a remote host: ${hostname}`);
  }
}

// Return bigint as a number, like PGlite. Test IDs are far below the safe limit.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export async function connect(url: string, options: pg.ClientConfig = {}): Promise<TestDatabase> {
  assertLocal(url);
  const client = new pg.Client({ ...options, connectionString: url });
  await client.connect();
  return {
    async query<Row>(sql: string, parameters?: unknown[]) {
      const { rows } = await client.query(sql, parameters);
      return { rows: rows as Row[] };
    },
    exec: (sql) => client.query(sql),
    close: () => client.end(),
  };
}
