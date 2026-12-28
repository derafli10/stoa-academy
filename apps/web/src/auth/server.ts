import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { policyVersion } from "@/legal/version";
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
  | {
      /** Without acceptance of the current terms, a learner can only accept, sign out or leave. */
      status: "ready" | "needs_acceptance";
      userId: string;
      displayName: string | null;
      timezone: string;
    };
type Status = Account["status"];

type ProfileRow = {
  display_name: string | null;
  timezone: string;
  policy_acceptances: { policy_version: string }[];
};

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
    .select("display_name, timezone, policy_acceptances(policy_version)")
    .eq("policy_acceptances.policy_version", policyVersion)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error(`Could not read the profile: ${error.code}`);
  if (!profile) return { status: "needs_onboarding", userId: data.claims.sub };
  return {
    status: profile.policy_acceptances.length > 0 ? "ready" : "needs_acceptance",
    userId: data.claims.sub,
    displayName: profile.display_name,
    timezone: profile.timezone,
  };
});

/** Where each kind of visitor belongs. */
const homes: Record<Status, string> = {
  not_configured: "/masuk",
  signed_out: "/masuk",
  needs_onboarding: "/persiapan",
  needs_acceptance: "/persetujuan",
  ready: "/belajar",
};
type LearnerAccount = Extract<Account, { displayName: string | null }>;

/** Sends the visitor to the page that fits their account, unless they are already there. */
export async function requireAccount(status: "needs_onboarding"): Promise<Account>;
export async function requireAccount(status: "ready" | "needs_acceptance"): Promise<LearnerAccount>;
export async function requireAccount(status: Status): Promise<Account> {
  const account = await getAccount();
  if (account.status !== status) redirect(homes[account.status]);
  return account;
}

/** For pages that also serve accounts without onboarding or without the current terms. */
export async function requireSignedIn() {
  const account = await getAccount();
  if (account.status === "not_configured" || account.status === "signed_out") redirect("/masuk");
  return account;
}
