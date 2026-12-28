import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { cookieOptions, readAuthConfig, type AuthConfig } from "./rules";

export const getAuthConfig = () => readAuthConfig(process.env);

/** Create a new client for every request. It acts as the signed-in learner. */
export async function createClient(config: AuthConfig) {
  const store = await cookies();
  return createServerClient(config.supabaseUrl, config.publishableKey, {
    cookieOptions: cookieOptions(config),
    cookies: {
      getAll: () => store.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies while rendering. The proxy refreshes the session instead.
        }
      },
    },
  });
}

export type Account =
  | { status: "not_configured" }
  | { status: "signed_out" }
  | { status: "needs_onboarding"; userId: string }
  | { status: "ready"; userId: string; displayName: string | null; timezone: string };

/** Who is asking? The token is verified; the database then applies its own access rules. */
export const getAccount = cache(async (): Promise<Account> => {
  // Account pages depend on the visitor, so they must never be built once and shared.
  await connection();
  const config = getAuthConfig();
  if (!config) return { status: "not_configured" };
  const supabase = await createClient(config);
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) return { status: "signed_out" };

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, timezone")
    .maybeSingle<{ display_name: string | null; timezone: string }>();
  if (error) throw new Error(`Could not read the profile: ${error.code}`);
  if (!profile) return { status: "needs_onboarding", userId: data.claims.sub };
  return {
    status: "ready",
    userId: data.claims.sub,
    displayName: profile.display_name,
    timezone: profile.timezone,
  };
});

/** Sends the visitor to the page that fits their account, unless they are already there. */
export async function requireAccount<Status extends "needs_onboarding" | "ready">(
  status: Status,
): Promise<Extract<Account, { status: Status }>> {
  const account = await getAccount();
  if (account.status === status) return account as Extract<Account, { status: Status }>;
  if (account.status === "ready") redirect("/belajar");
  if (account.status === "needs_onboarding") redirect("/persiapan");
  redirect("/masuk");
}

/** For pages that also serve accounts without onboarding. */
export async function requireSignedIn() {
  const account = await getAccount();
  if (account.status === "ready" || account.status === "needs_onboarding") return account;
  redirect("/masuk");
}
