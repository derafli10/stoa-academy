import { z } from "zod";
import { policyVersion } from "../legal/version";

/** Pure login rules, kept apart from Next.js and Supabase so they can be tested alone. */
export type AuthConfig = Readonly<{
  supabaseUrl: string;
  publishableKey: string;
  siteUrl: string;
}>;

const webAddress = z.url({ protocol: /^https?$/ });

/** Returns null when login is not set up. Throws when it is set up in an unsafe way. */
export function readAuthConfig(env: Readonly<Record<string, string | undefined>>) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SITE_URL } = env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SITE_URL) return null;
  if (!SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_PUBLISHABLE_KEY must be a publishable key, never a secret key");
  }
  const config: AuthConfig = {
    supabaseUrl: webAddress.parse(SUPABASE_URL),
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    siteUrl: webAddress.parse(SITE_URL),
  };
  return config;
}

/** Login runs on the server only, so scripts in the browser never need these cookies. */
export const cookieOptions = (config: AuthConfig) =>
  ({
    httpOnly: true,
    sameSite: "lax",
    secure: config.siteUrl.startsWith("https:"),
    path: "/",
  }) as const;

/** Google refuses to sign people in inside the browsers of many apps. */
export function isInAppBrowser(userAgent: string | null): boolean {
  return /; wv\)|FBAN|FBAV|FB_IAB|Instagram|BytedanceWebview|musical_ly|TikTok|\bLine\/|MicroMessenger|Snapchat|Twitter/i.test(
    userAgent ?? "",
  );
}

const loginNotices = ["cancelled", "failed", "signed_out"] as const;
export type LoginNotice = (typeof loginNotices)[number];

export function parseLoginNotice(value: unknown): LoginNotice | null {
  return loginNotices.find((notice) => notice === value) ?? null;
}

/** Learners type a word, because deleting an account cannot be undone. */
export const isDeletionConfirmed = (value: FormDataEntryValue | null) =>
  typeof value === "string" && value.trim().toUpperCase() === "HAPUS";

export const defaultTimezone = "Asia/Jakarta";

function knownTimezone(value: FormDataEntryValue | null): string {
  if (typeof value !== "string" || value === "") return defaultTimezone;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return defaultTimezone;
  }
}

export type AcceptanceError = "terms" | "changed";

/** The form sends the version it showed. Returns null when that version is in force. */
export function checkAcceptance(value: FormDataEntryValue | null): AcceptanceError | null {
  if (value === null) return "terms";
  return value === policyVersion ? null : "changed";
}

export type OnboardingResult =
  | { ok: true; value: { displayName: string | null; timezone: string } }
  | { ok: false; error: "age" | AcceptanceError | "name" };

export function parseOnboarding(form: FormData): OnboardingResult {
  if (form.get("isAdult") !== "on") return { ok: false, error: "age" };
  const refused = checkAcceptance(form.get("acceptsTerms"));
  if (refused) return { ok: false, error: refused };
  const entry = form.get("displayName");
  const displayName = typeof entry === "string" ? entry.trim() : "";
  if (displayName.length > 50) return { ok: false, error: "name" };
  return {
    ok: true,
    value: {
      displayName: displayName === "" ? null : displayName,
      timezone: knownTimezone(form.get("timezone")),
    },
  };
}
