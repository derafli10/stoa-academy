import type { ChildProcess } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { policyVersion } from "../../apps/web/src/legal/version";
import { anonymous, apiUrl, createAccount, signUpLearner } from "./stack";
import { siteUrl, startWebApp, Visitor } from "./web-app";

let app: ChildProcess;
beforeAll(async () => {
  app = await startWebApp();
});
afterAll(() => {
  app.kill();
});

const at = (path: string) => expect.stringMatching(new RegExp(`${path.replace("?", "\\?")}$`));
const session = ({ cookies }: Visitor) => [...cookies.keys()].filter((name) => name.includes("auth-token"));

describe("a visitor who is not signed in", () => {
  it.each(["/", "/masuk"])("finds the privacy policy and the terms on %s", async (path) => {
    const { text } = await new Visitor().open(path);
    for (const page of ["/privasi", "/ketentuan"]) {
      expect(text).toContain(`href="${page}"`);
      expect((await new Visitor().open(page)).status).toBe(200);
    }
  });

  it.each([
    "/akun",
    "/akun/hapus",
    "/persiapan",
    "/persetujuan",
    "/belajar",
    "/belajar/ulang",
    "/belajar/P1-U099",
    "/belajar/P1-U099/tes/a",
    "/belajar/P1-U099/1",
  ])("is sent from %s to the login page", async (path) => {
    expect(await new Visitor().open(path)).toMatchObject({ status: 307, location: at("/masuk") });
  });

  it("can start Google login with a protected return address", async () => {
    const visitor = new Visitor();
    const { status, location, headers } = await visitor.submit("/masuk", "Lanjut dengan Google");
    expect(status).toBe(303);
    const target = new URL(location ?? "");
    expect(target.origin + target.pathname).toBe(`${apiUrl}/auth/v1/authorize`);
    expect(Object.fromEntries(target.searchParams)).toMatchObject({
      provider: "google",
      redirect_to: `${siteUrl}/auth/callback`,
      code_challenge_method: "s256",
      prompt: "select_account",
    });
    const verifier = headers.getSetCookie().find((cookie) => cookie.includes("code-verifier"));
    expect(verifier).toMatch(/HttpOnly/i);
    expect(verifier).toMatch(/SameSite=lax/i);
  });

  it.each([
    ["error=access_denied", "/masuk?info=cancelled"],
    ["error=server_error", "/masuk?info=failed"],
    ["code=not-a-real-code", "/masuk?info=failed"],
    ["code=x&next=https://evil.example", "/masuk?info=failed"],
  ])("returns safely from a failed login: %s", async (query, path) => {
    const visitor = new Visitor();
    const { status, location } = await visitor.open(`/auth/callback?${query}`);
    expect(status).toBe(307);
    expect(location).toBe(`${siteUrl}${path}`);
    expect(session(visitor)).toEqual([]);
  });

  it("cannot use a session cookie they wrote themselves", async () => {
    const visitor = new Visitor();
    const { email, password } = await createAccount();
    await visitor.signIn(email, password);
    // Long sessions are split over numbered cookies.
    const names = session(visitor).sort();
    const joined = names.map((name) => visitor.cookies.get(name) ?? "").join("");
    const stored = JSON.parse(
      Buffer.from(joined.replace("base64-", ""), "base64url").toString(),
    ) as { access_token: string };
    const [head, , signature] = stored.access_token.split(".");
    const claims = { sub: "00000000-0000-4000-8000-000000000001", exp: 9999999999 };
    const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
    stored.access_token = [head, body, signature].join(".");
    const forged = `base64-${Buffer.from(JSON.stringify(stored)).toString("base64url")}`;
    const size = Math.ceil(forged.length / names.length);
    names.forEach((name, index) => {
      visitor.cookies.set(name, forged.slice(index * size, (index + 1) * size));
    });
    expect(await visitor.open("/akun")).toMatchObject({ location: at("/masuk") });
  });
});

describe("a new learner", () => {
  it("finishes onboarding, sees the account, and signs out", async () => {
    const visitor = new Visitor();
    const { email, password } = await createAccount();
    await visitor.signIn(email, password);

    expect(await visitor.open("/akun")).toMatchObject({ location: at("/persiapan") });

    const refused = await visitor.submit("/persiapan", "Simpan dan lanjut", {
      displayName: "Ana <b>",
    });
    expect(refused.text).toContain("Centang pernyataan usia");
    const undecided = await visitor.submit("/persiapan", "Simpan dan lanjut", { isAdult: "on" });
    expect(undecided.text).toContain("Setujui Ketentuan Layanan");
    expect(await visitor.open("/akun")).toMatchObject({ location: at("/persiapan") });

    const saved = await visitor.submit("/persiapan", "Simpan dan lanjut", {
      displayName: "Ana <b>",
      isAdult: "on",
      acceptsTerms: policyVersion,
      timezone: "Asia/Makassar",
    });
    expect(saved).toMatchObject({ status: 303, location: at("/belajar") });

    const account = await visitor.open("/akun");
    expect(account.status).toBe(200);
    expect(account.text).toContain("Ana &lt;b&gt;");
    expect(account.headers.get("cache-control")).toMatch(/no-store/);
    expect(await visitor.open("/masuk")).toMatchObject({ location: at("/belajar") });
    expect(await visitor.open("/persiapan")).toMatchObject({ location: at("/belajar") });

    // Another visitor must not see this page.
    expect(await new Visitor().open("/akun")).toMatchObject({ location: at("/masuk") });

    const left = await visitor.submit("/akun", "Keluar dari akun");
    expect(left.location).toMatch(/\/masuk\?info=signed_out$/);
    expect(session(visitor)).toEqual([]);
    expect(await visitor.open("/akun")).toMatchObject({ location: at("/masuk") });
  });
});

describe("a learner who accepted older terms", () => {
  it("must accept the new terms before going on", async () => {
    const visitor = new Visitor();
    const { email, password, learner } = await signUpLearner("0.0");
    await visitor.signIn(email, password);
    for (const path of ["/akun", "/belajar", "/belajar/ulang", "/persiapan"]) {
      expect(await visitor.open(path)).toMatchObject({ location: at("/persetujuan") });
    }
    // Leaving must stay possible without accepting.
    const page = await visitor.open("/persetujuan");
    expect(page.text).toContain("/akun/hapus");
    expect(page.text).toContain("Keluar dari akun");
    expect((await visitor.open("/akun/hapus")).text).toContain('href="/persetujuan"');

    const button = "Setuju dan lanjut";
    expect((await visitor.submit("/persetujuan", button)).text).toContain("Setujui Ketentuan");
    const outdated = await visitor.submit("/persetujuan", button, { acceptsTerms: "0.0" });
    expect(outdated.text).toContain("baru saja berubah");
    expect(await visitor.open("/belajar")).toMatchObject({ location: at("/persetujuan") });

    const accepted = await visitor.submit("/persetujuan", button, { acceptsTerms: policyVersion });
    expect(accepted).toMatchObject({ status: 303, location: at("/belajar") });
    expect((await visitor.open("/belajar")).status).toBe(200);
    expect(await visitor.open("/persetujuan")).toMatchObject({ location: at("/belajar") });
    const { body } = await learner.get("policy_acceptances?select=policy_version&order=policy_version");
    expect(body).toEqual([{ policy_version: "0.0" }, { policy_version: policyVersion }]);
  });
});

describe("deleting an account", () => {
  const button = "Hapus akun selamanya";

  it("needs the word, then removes the account and signs the learner out", async () => {
    const visitor = new Visitor();
    const { id, email, password, learner } = await signUpLearner();
    await visitor.signIn(email, password);
    const refused = await visitor.submit("/akun/hapus", button, { confirmation: "ya" });
    expect(refused.text).toContain("Ketik HAPUS");
    expect((await visitor.open("/akun")).status).toBe(200);

    const deleted = await visitor.submit("/akun/hapus", button, { confirmation: "hapus" });
    expect(deleted).toMatchObject({ status: 303, location: at("/akun/terhapus") });
    expect(session(visitor)).toEqual([]);
    const receipt = await visitor.open("/akun/terhapus");
    expect(receipt.text).toContain("Akunmu sudah dihapus");
    expect(receipt.text).toContain(id);
    expect(receipt.headers.get("cache-control")).toMatch(/no-store/);
    expect(await new Visitor().open("/akun/terhapus")).toMatchObject({ location: at("/masuk") });

    // The old access token is still valid for a while, but opens nothing.
    expect((await learner.get(`profiles?user_id=eq.${id}`)).body).toEqual([]);
    await expect(new Visitor().signIn(email, password)).rejects.toThrow();
  });

  it("is possible before onboarding", async () => {
    const visitor = new Visitor();
    const { email, password } = await createAccount();
    await visitor.signIn(email, password);
    expect((await visitor.open("/persiapan")).text).toContain("/akun/hapus");
    const deleted = await visitor.submit("/akun/hapus", button, { confirmation: "HAPUS" });
    expect(deleted.location).toMatch(/\/akun\/terhapus$/);
    await expect(new Visitor().signIn(email, password)).rejects.toThrow();
  });

  it("is refused to anyone who is not signed in", async () => {
    expect((await anonymous.rpc("delete_my_account", {})).status).toBeGreaterThanOrEqual(400);
  });
});
