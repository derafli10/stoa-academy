import { execSync } from "node:child_process";
import { defineConfig } from "vitest/config";

/** Runs tests against the local stack from `supabase start`. Never against a hosted project. */
const names = {
  "db.url": "TEST_DATABASE_URL",
  "api.url": "TEST_API_URL",
  "auth.publishable_key": "TEST_PUBLISHABLE_KEY",
  "auth.secret_key": "TEST_SECRET_KEY",
};
const flags = Object.entries(names).map(([name, variable]) => `--override-name ${name}=${variable}`);
const status = JSON.parse(
  execSync(`pnpm --silent exec supabase status --output json ${flags.join(" ")}`, {
    encoding: "utf8",
  }),
) as Record<string, string>;

const env: Record<string, string> = {};
for (const variable of Object.values(names)) {
  const value = status[variable];
  if (!value) throw new Error(`The local Supabase stack did not report ${variable}`);
  env[variable] = value;
}

export default defineConfig({
  test: {
    env,
    include: ["tests/**/*.test.ts"],
    // The files share one database.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
