"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { policyVersion } from "@/legal/version";
import { receiptCookie, receiptMinutes, writeDeletionReceipt } from "./deletion-receipt";
import {
  checkAcceptance,
  cookieOptions,
  defaultTimezone,
  isDeletionConfirmed,
  parseOnboarding,
  type AcceptanceError,
} from "./rules";
import { createClient, getAuthConfig, requireAccount, requireSignedIn } from "./server";

export async function startGoogleLogin() {
  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", config.siteUrl).href,
      // Always show the account list, because devices are often shared.
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) redirect("/masuk?info=failed");
  redirect(data.url);
}

export type OnboardingError = "age" | AcceptanceError | "name" | "save";

export async function finishOnboarding(
  _previous: OnboardingError | null,
  form: FormData,
): Promise<OnboardingError> {
  await requireAccount("needs_onboarding");
  const parsed = parseOnboarding(form);
  if (!parsed.ok) return parsed.error;

  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
  const { error } = await supabase.rpc("complete_onboarding", {
    p_display_name: parsed.value.displayName,
    p_ui_language: "id",
    p_timezone: parsed.value.timezone,
    p_age_confirmed: true,
    p_policy_version: policyVersion,
  });
  if (error) {
    console.error("Onboarding failed", { code: error.code });
    return "save";
  }
  redirect("/belajar");
}

/** For learners who accepted an older version of the terms. */
export async function acceptTerms(
  _previous: AcceptanceError | "save" | null,
  form: FormData,
): Promise<AcceptanceError | "save"> {
  await requireAccount("needs_acceptance");
  const refused = checkAcceptance(form.get("acceptsTerms"));
  if (refused) return refused;

  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
  const { error } = await supabase.rpc("accept_policy", { p_policy_version: policyVersion });
  if (error) {
    console.error("Accepting the terms failed", { code: error.code });
    return "save";
  }
  redirect("/belajar");
}

export async function signOut() {
  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
  // Only this device. Other devices stay signed in.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/masuk?info=signed_out");
}

export type DeletionError = "confirmation" | "failed";

export async function deleteAccount(
  _previous: DeletionError | null,
  form: FormData,
): Promise<DeletionError> {
  const account = await requireSignedIn();
  if (!isDeletionConfirmed(form.get("confirmation"))) return "confirmation";

  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    console.error("Account deletion failed", { code: error.code });
    return "failed";
  }
  // The sessions are gone with the account, so only this browser's cookies are left.
  const store = await cookies();
  for (const { name } of store.getAll()) if (name.startsWith("sb-")) store.delete(name);
  const receipt = writeDeletionReceipt({
    userId: account.userId,
    deletedAt: new Date().toISOString(),
    timezone: account.status === "needs_onboarding" ? defaultTimezone : account.timezone,
  });
  store.set(receiptCookie, receipt, {
    ...cookieOptions(config),
    path: "/akun/terhapus",
    maxAge: receiptMinutes * 60,
  });
  redirect("/akun/terhapus");
}
