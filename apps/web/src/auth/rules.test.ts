import { describe, expect, it } from "vitest";
import { policyVersion } from "../legal/version";
import {
  checkAcceptance,
  isDeletionConfirmed,
  isInAppBrowser,
  parseLoginNotice,
  parseOnboarding,
  readAuthConfig,
} from "./rules";

describe("login configuration", () => {
  const complete = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fake",
    SITE_URL: "https://stoa.example",
  };

  it("is read when every value is present", () => {
    expect(readAuthConfig(complete)).toEqual({
      supabaseUrl: "https://example.supabase.co",
      publishableKey: "sb_publishable_fake",
      siteUrl: "https://stoa.example",
    });
  });

  it.each(Object.keys(complete))("is off without %s", (name) => {
    expect(readAuthConfig({ ...complete, [name]: undefined })).toBeNull();
    expect(readAuthConfig({ ...complete, [name]: "" })).toBeNull();
  });

  it.each(["sb_secret_fake", "service_role"])("refuses the secret key %s", (key) => {
    expect(() => readAuthConfig({ ...complete, SUPABASE_PUBLISHABLE_KEY: key })).toThrow(
      "publishable key",
    );
  });

  it("refuses an address that is not a web address", () => {
    expect(() => readAuthConfig({ ...complete, SITE_URL: "javascript:alert(1)" })).toThrow();
  });
});

describe("in-app browsers", () => {
  it.each([
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0",
    "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/500.0]",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/139.0 Mobile Safari/537.36 BytedanceWebview/d8a21c6",
    "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari Line/15.0.0",
  ])("are recognised: %s", (userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(true);
  });

  it.each([
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1",
    "",
    null,
  ])("are not confused with a normal browser: %s", (userAgent) => {
    expect(isInAppBrowser(userAgent)).toBe(false);
  });
});

describe("login notices", () => {
  it.each(["cancelled", "failed", "signed_out"])("accept %s", (notice) => {
    expect(parseLoginNotice(notice)).toBe(notice);
  });

  it.each([undefined, "", "<script>", "constructor", ["failed", "failed"]])(
    "ignore %j",
    (notice) => {
      expect(parseLoginNotice(notice)).toBeNull();
    },
  );
});

describe("confirming account deletion", () => {
  it.each(["HAPUS", " hapus "])("accepts %j", (word) => {
    expect(isDeletionConfirmed(word)).toBe(true);
  });

  it.each([null, "", "HAPUS AKUN", "ya", new File([], "HAPUS")])("refuses %j", (word) => {
    expect(isDeletionConfirmed(word)).toBe(false);
  });
});

describe("onboarding form", () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(values)) data.set(name, value);
    return parseOnboarding(data);
  };

  it("accepts a name, a confirmed age and a time zone", () => {
    expect(form({ displayName: "  Ana  ", isAdult: "on", acceptsTerms: policyVersion, timezone: "Asia/Makassar" })).toEqual({
      ok: true,
      value: { displayName: "Ana", timezone: "Asia/Makassar" },
    });
  });

  it("treats the name as optional", () => {
    expect(form({ displayName: " ", isAdult: "on", acceptsTerms: policyVersion, timezone: "Asia/Jakarta" })).toMatchObject({
      value: { displayName: null },
    });
  });

  it("requires the age confirmation", () => {
    expect(form({ displayName: "Ana" })).toEqual({ ok: false, error: "age" });
    expect(form({ displayName: "Ana", isAdult: "false" })).toEqual({ ok: false, error: "age" });
  });

  it("requires the terms to be accepted", () => {
    const rest = { displayName: "Ana", isAdult: "on" };
    expect(form(rest)).toEqual({ ok: false, error: "terms" });
    expect(form({ ...rest, acceptsTerms: "0.0" })).toEqual({ ok: false, error: "changed" });
  });

  it("accepts only the version that is in force, so nobody accepts an unseen text", () => {
    expect(checkAcceptance(policyVersion)).toBeNull();
    expect(checkAcceptance(null)).toBe("terms");
    for (const old of ["0.0", "on", "", new File([], policyVersion)]) {
      expect(checkAcceptance(old)).toBe("changed");
    }
  });

  it("refuses a name longer than 50 characters", () => {
    expect(form({ displayName: "x".repeat(51), isAdult: "on", acceptsTerms: policyVersion })).toEqual({
      ok: false,
      error: "name",
    });
  });

  it.each(["", "Mars/Base", "'; drop table"])("uses Jakarta time for the zone %j", (timezone) => {
    expect(form({ isAdult: "on", acceptsTerms: policyVersion, timezone })).toMatchObject({
      ok: true,
      value: { timezone: "Asia/Jakarta" },
    });
  });
});
