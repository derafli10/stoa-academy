import { randomUUID } from "node:crypto";
import { policyVersion } from "../../apps/web/src/legal/version";
import { assertLocal } from "../database/postgres";

function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Run these tests with pnpm test:supabase.`);
  return value;
}

export const databaseUrl = setting("TEST_DATABASE_URL");
export const apiUrl = setting("TEST_API_URL");
export const publishableKey = setting("TEST_PUBLISHABLE_KEY");
const secretKey = setting("TEST_SECRET_KEY");
assertLocal(apiUrl);

export type ApiResponse = { status: number; body: unknown };

async function request(
  path: string,
  headers: Record<string, string>,
  body?: object,
): Promise<ApiResponse> {
  const response = await fetch(`${apiUrl}${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...headers },
    ...(body && { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, body: text === "" ? null : (JSON.parse(text) as unknown) };
}

function client(headers: Record<string, string>) {
  return {
    get: (path: string, extra: Record<string, string> = {}) =>
      request(`/rest/v1/${path}`, { ...headers, ...extra }),
    rpc: (name: string, body: object) => request(`/rest/v1/rpc/${name}`, headers, body),
    /** Asks for a temporary link to a recording. */
    sign: (path: string) =>
      request(`/storage/v1/object/sign/listening/${path}`, headers, { expiresIn: 60 }),
    /** Calls a function that must succeed and returns its result. */
    async call<Result = Record<string, unknown>>(name: string, body: object): Promise<Result> {
      const response = await this.rpc(name, body);
      if (response.status >= 300) {
        throw new Error(`${name} failed: ${response.status} ${JSON.stringify(response.body)}`);
      }
      return response.body as Result;
    },
  };
}
export type Client = ReturnType<typeof client>;

export const anonymous = client({ apikey: publishableKey });
export const server = client({ apikey: secretKey });

/** Uploads a file the way the owner does in the dashboard. Returns the HTTP status. */
export async function uploadRecording(path: string, bytes: Uint8Array<ArrayBuffer>) {
  const { status } = await fetch(`${apiUrl}/storage/v1/object/listening/${path}`, {
    method: "POST",
    headers: { apikey: secretKey, "content-type": "audio/mpeg" },
    body: bytes,
  });
  return status;
}

/** Creates a throwaway account that has not finished onboarding. */
export async function createAccount() {
  const email = `learner-${randomUUID()}@example.test`;
  const password = randomUUID();
  const created = await request(
    "/auth/v1/admin/users",
    { apikey: secretKey },
    { email, password, email_confirm: true, user_metadata: { role: "admin" } },
  );
  const { id } = created.body as { id?: string };
  if (!id) throw new Error(`Could not create a test account: ${created.status}`);
  return { id, email, password };
}

/** Creates a learner who is signed in and ready to learn. */
export async function signUpLearner(acceptedVersion = policyVersion) {
  const { id, email, password } = await createAccount();
  const signedIn = await request(
    "/auth/v1/token?grant_type=password",
    { apikey: publishableKey },
    { email, password },
  );
  const { access_token: token } = signedIn.body as { access_token?: string };
  if (!token) throw new Error(`Could not sign in: ${signedIn.status}`);
  const learner = client({ apikey: publishableKey, authorization: `Bearer ${token}` });
  await learner.call("complete_onboarding", {
    p_display_name: "Fake",
    p_ui_language: "id",
    p_timezone: "Asia/Jakarta",
    p_age_confirmed: true,
    p_policy_version: acceptedVersion,
  });
  return { id, email, password, learner };
}
