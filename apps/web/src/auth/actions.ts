"use server";

import { redirect } from "next/navigation";
import { parseOnboarding } from "./rules";
import { createClient, getAuthConfig, requireAccount } from "./server";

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

export type OnboardingError = "age" | "name" | "save";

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
  });
  if (error) {
    console.error("Onboarding failed", { code: error.code });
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
