type Settings = Readonly<Record<string, string | undefined>>;

const thisComputer = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isOnThisComputer(address: string | undefined): boolean {
  return address !== undefined && URL.canParse(address)
    ? thisComputer.has(new URL(address).hostname)
    : false;
}

/**
 * Where GLM may run. The owner limited it to development and demos (ADR-0011), so it is never on
 * for the live site, and never for accounts in a hosted database.
 */
export function feedbackAccess(env: Settings): Readonly<{ sample: boolean; learners: boolean }> {
  const mode = env.WRITING_FEEDBACK;
  const sample =
    (mode === "development" || mode === "demo") &&
    Boolean(env.OPENROUTER_API_KEY) &&
    env.VERCEL_ENV !== "production";
  return {
    sample,
    learners: sample && mode === "development" && isOnThisComputer(env.SUPABASE_URL),
  };
}
