import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fakeUnit } from "../database/fake-content";
import { connect } from "../database/postgres";
import type { TestDatabase } from "../database/test-database";
import { anonymous, databaseUrl, server, signUpLearner, type Client } from "./stack";

/** Runs after tests/database, because it saves fake content that cannot be deleted. */
let owner: TestDatabase;
let ana: Client;
let anaId: string;
let budi: Client;

const id = async (sql: string) => {
  const { rows } = await owner.query<{ id: number }>(sql);
  if (!rows[0]) throw new Error(`Nothing found for: ${sql}`);
  return rows[0].id;
};
const session = (n: number) =>
  id(`select id from public.sessions where session_key = 'STOA-P1-U001-S0${n}'`);
const item = (key: string) =>
  id(`select v.id from public.item_versions v join public.items i on i.id = v.item_id
      where i.item_key = '${key}'`);
const quizKey = "STOA-P1-U001-S01-QST-001";
const together = <T>(run: () => Promise<T>) => Promise.all(Array.from({ length: 8 }, run));
const unique = (values: unknown[]) => new Set(values).size;

beforeAll(async () => {
  owner = await connect(databaseUrl);
  await server.call("publish_content", { p_bundle: fakeUnit() });
});
afterAll(() => owner.close());
/** Few accounts are created, because the local stack limits sign-ins too. */
async function useNewLearner() {
  const { id, learner } = await signUpLearner();
  ana = learner;
  anaId = id;
}

describe("the Data API", () => {
  beforeAll(async () => {
    await useNewLearner();
    budi = (await signUpLearner()).learner;
  });

  it("shows published sessions to a signed-in learner", async () => {
    const { status, body } = await ana.get(
      "sessions?select=session_key&session_key=like.STOA-P1-U001-*",
    );
    expect(status).toBe(200);
    expect(body).toHaveLength(5);
  });

  it.each(["units", "items", "profiles", "outcome_evidence"])(
    "RLS-02: refuses %s without signing in",
    async (table) => {
      const { status, body } = await anonymous.get(table);
      expect([401, 403]).toContain(status);
      expect(body).toMatchObject({ code: "42501" });
    },
  );

  it("RLS-07: does not expose the private schema", async () => {
    for (const client of [ana, server]) {
      const { status } = await client.get("item_keys", { "accept-profile": "private" });
      expect(status).toBeGreaterThanOrEqual(400);
    }
  });

  it("RLS-08: hides form and review questions", async () => {
    expect(await ana.get("items?kind=neq.session")).toEqual({ status: 200, body: [] });
    expect((await ana.get("assessment_form_items")).status).toBe(403);
  });

  it("RLS-10, RLS-13: gives no server access through user metadata", async () => {
    for (const [name, body] of [
      ["publish_content", { p_bundle: {} }],
      ["set_role", { p_user_id: anaId, p_role: "admin", p_enabled: true }],
    ] as const) {
      expect((await ana.rpc(name, body)).status).toBe(403);
    }
  });

  it("RLS-03: shows each learner only their own profile", async () => {
    expect((await ana.get("profiles?select=user_id")).body).toEqual([{ user_id: anaId }]);
    expect((await budi.get(`profiles?user_id=eq.${anaId}`)).body).toEqual([]);
  });
});

describe("simultaneous requests", () => {
  beforeEach(useNewLearner);

  it("ASM-03: open one session run", async () => {
    const p_session_id = await session(1);
    const runs = await together(() => ana.call<string>("start_session", { p_session_id }));
    expect(unique(runs)).toBe(1);
    expect((await ana.get("user_session_progress")).body).toHaveLength(1);
  });

  it("ASM-03: open one assessment attempt", async () => {
    const p_form_id = await id(
      "select id from public.assessment_forms where form_key = 'ASM-P1-U001-UNIT-A'",
    );
    const attempts = await together(() =>
      ana.call<{ attemptId: string }>("start_attempt", { p_form_id }),
    );
    expect(unique(attempts.map(({ attemptId }) => attemptId))).toBe(1);
    expect((await ana.get("assessment_responses")).body).toHaveLength(2);
  });

  const mistake = async () => {
    const p_session_progress_id = await ana.call<string>("start_session", {
      p_session_id: await session(1),
    });
    const answer = {
      p_request_id: randomUUID(),
      p_session_progress_id,
      p_item_version_id: await item(quizKey),
      p_response: "a",
    };
    const results = await together(() => ana.call("submit_activity", answer));
    const { body } = await ana.get("mistake_log?select=id,wrong_count,review_stage");
    return { results, log: body as { id: string }[] };
  };

  it("ASM-04: count a repeated answer once", async () => {
    const { results, log } = await mistake();
    expect(unique(results.map((result) => JSON.stringify(result)))).toBe(1);
    expect((await ana.get("activity_responses")).body).toHaveLength(1);
    expect(log).toMatchObject([{ wrong_count: 1, review_stage: 1 }]);
  });

  it("MIE-12: advance a review by one stage only", async () => {
    const { log } = await mistake();
    const issued = await together(() =>
      ana.call<{ reviewId: string }>("start_review", { p_mistake_id: log[0]?.id }),
    );
    expect(unique(issued.map(({ reviewId }) => reviewId))).toBe(1);
    await owner.query("update public.mistake_log set next_review_at = now() where user_id = $1", [
      anaId,
    ]);
    const answers = await together(() =>
      ana.rpc("submit_review", {
        p_request_id: randomUUID(),
        p_review_id: issued[0]?.reviewId,
        p_response: "b",
      }),
    );
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
    expect((await ana.get("mistake_log?select=review_stage")).body).toEqual([{ review_stage: 2 }]);
  });
});

describe("simultaneous feedback requests", () => {
  const set = (key: string, value: number) =>
    owner.query("update private.app_settings set value = $2 where key = $1", [key, value]);
  afterAll(async () => {
    await set("ai_feedback_enabled", 0);
    await set("ai_evaluations_project_24h", 40);
  });

  it("stay within the limit of the whole project", async () => {
    const learners = await Promise.all([signUpLearner(), signUpLearner(), signUpLearner()]);
    const p_session_id = await session(1);
    const p_item_version_id = await item("STOA-P1-U001-S01-WRT-001");
    const { rows } = await owner.query<{ used: number }>(
      "select count(*)::int as used from private.writing_feedback_requests",
    );
    await set("ai_feedback_enabled", 1);
    await set("ai_evaluations_project_24h", (rows[0]?.used ?? 0) + 1);
    const requests = await Promise.all(
      learners.map(async ({ learner }) => {
        await learner.call("set_consent", {
          p_purpose: "ai_feedback",
          p_granted: true,
          p_policy_version: "fake",
        });
        return {
          learner,
          p_session_progress_id: await learner.call<string>("start_session", { p_session_id }),
        };
      }),
    );
    const answers = await Promise.all(
      requests.map(({ learner, p_session_progress_id }) =>
        learner.rpc("start_writing_feedback", {
          p_session_progress_id,
          p_item_version_id,
          p_consent_version: "fake",
          p_provider: "fake",
          p_model: "fake",
          p_prompt_version: "fake",
        }),
      ),
    );
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
  });
});

describe("scheduled clean-up", () => {
  it("runs once a day", async () => {
    const { rows } = await owner.query(
      "select schedule, command, active from cron.job where jobname = 'purge-expired'",
    );
    expect(rows).toEqual([
      { schedule: "23 18 * * *", command: "select private.purge_expired()", active: true },
    ]);
  });

  it("deletes the sign-in sessions with the account", async () => {
    const { id, learner } = await signUpLearner();
    const sessions = async () =>
      (await owner.query("select 1 from auth.sessions where user_id = $1", [id])).rows.length;
    expect(await sessions()).toBe(1);
    await learner.call("delete_my_account", {});
    expect(await sessions()).toBe(0);
  });
});
