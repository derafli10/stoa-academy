import type { ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fakeUnit } from "../database/fake-content";
import { server, signUpLearner, type Client } from "./stack";
import { startWebApp, Visitor } from "./web-app";

type Bundle = {
  outcomes: { version: number }[];
  errorPatterns: { version: number }[];
  items: { itemKey: string; key: { rationale: string } | null }[];
};
type Session = {
  sessionId: number;
  items: { itemKey: string; itemVersionId: number }[];
};

const unit = "/belajar/P1-U099";
let app: ChildProcess;
let bundle: Bundle;
let ana: Client;
let anaPages: Visitor;
let budiPages: Visitor;

async function newLearner() {
  const { learner, email, password } = await signUpLearner();
  const visitor = new Visitor();
  await visitor.signIn(email, password);
  return { learner, visitor };
}
const session = (n: number) =>
  ana.call<Session>("get_session", { p_unit_code: "P1-U099", p_session_no: n });
/** The visible text, without the data that Next.js adds for the browser. */
const visible = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ");

beforeAll(async () => {
  app = await startWebApp();
  bundle = JSON.parse(await readFile("content/sample/bundle.json", "utf8")) as Bundle;
  // The fake unit of the other tests uses the same outcome keys, so it goes first.
  await server.call("publish_content", { p_bundle: fakeUnit() });
  const next = <Entry extends object>(entries: Entry[]) =>
    entries.map((entry) => ({ ...entry, version: 2 }));
  await server.call("publish_content", {
    p_bundle: {
      ...bundle,
      outcomes: next(bundle.outcomes),
      errorPatterns: next(bundle.errorPatterns),
    },
  });
  const first = await newLearner();
  ana = first.learner;
  anaPages = first.visitor;
  budiPages = (await newLearner()).visitor;
});
afterAll(() => {
  app.kill();
});

describe("learning pages of a signed-in learner", () => {
  it("list the published sessions", async () => {
    const { status, text, headers } = await anaPages.open(unit);
    expect(status).toBe(200);
    expect(headers.get("cache-control")).toMatch(/no-store/);
    expect(text.match(new RegExp(`href="${unit}/\\d"`, "g"))).toHaveLength(5);
    expect(visible(text)).not.toMatch(/Sedang dikerjakan|Selesai/);
  });

  it("open a session without sending any answer to the browser", async () => {
    const { status, text } = await anaPages.open(`${unit}/1`);
    expect(status).toBe(200);
    expect(visible(text)).toContain("Mulai sesi");
    expect(text).toContain("STOA-P1-U099-S01-QST-001");
    for (const { key } of bundle.items) if (key) expect(text).not.toContain(key.rationale);
  });

  it("resume at the saved step, and only for the learner who saved it", async () => {
    const { sessionId, items } = await session(1);
    const run = await ana.call<string>("start_session", { p_session_id: sessionId });
    for (const { itemVersionId } of items) {
      await ana.call("submit_activity", {
        p_request_id: randomUUID(),
        p_session_progress_id: run,
        p_item_version_id: itemVersionId,
        p_response: "a",
      });
    }
    await ana.call("save_position", { p_session_progress_id: run, p_block_key: "finish" });

    expect(visible((await anaPages.open(`${unit}/1`)).text)).toContain("Hampir selesai");
    expect(visible((await anaPages.open(unit)).text)).toContain("Sedang dikerjakan");
    expect(visible((await budiPages.open(`${unit}/1`)).text)).toContain("Mulai sesi");
    expect(visible((await budiPages.open(unit)).text)).not.toContain("Sedang dikerjakan");

    await ana.call("complete_session", {
      p_request_id: randomUUID(),
      p_session_progress_id: run,
      p_reflection_note: "Catatan <b>palsu</b>",
    });
    const result = await anaPages.open(`${unit}/1`);
    expect(visible(result.text)).toContain("Sesi selesai");
    expect(result.text).toContain("Catatan &lt;b&gt;palsu");
    expect((await budiPages.open(`${unit}/1`)).text).not.toContain("palsu");
  });

  it("show due and later reviews of this learner only", async () => {
    const { sessionId, items } = await session(4);
    const run = await ana.call<string>("start_session", { p_session_id: sessionId });
    const answer = () =>
      ana.call<{ isMistake: boolean }>("submit_activity", {
        p_request_id: randomUUID(),
        p_session_progress_id: run,
        p_item_version_id: items[0]?.itemVersionId,
        p_response: "a",
      });
    expect(await answer()).toMatchObject({ isMistake: true });

    const later = visible((await anaPages.open("/belajar/ulang")).text);
    expect(later).toContain("Tidak ada yang perlu diulang hari ini");
    expect(later).toContain("Tertukar antara do dan does");
    expect(visible((await budiPages.open("/belajar/ulang")).text)).toContain("Belum ada kesalahan");
  });

  it("open the Unit Assessment, its result and the next form for this learner only", async () => {
    const test = `${unit}/tes/a`;
    expect(visible((await anaPages.open(test)).text)).toContain("Mulai tes");
    const [form] = await ana.call<{ formId: number }[]>("get_assessments", {
      p_unit_code: "P1-U099",
    });
    // Opening the page must not start the attempt.
    expect(form).toMatchObject({ status: "not_started" });
    const { attemptId } = await ana.call<{ attemptId: string }>("start_attempt", {
      p_form_id: form?.formId,
    });
    const taking = await anaPages.open(test);
    expect(visible(taking.text)).toContain("Bagian 1 dari 5");
    for (const { itemKey, key } of bundle.items) {
      if (key && itemKey.startsWith("ASM")) expect(taking.text).not.toContain(key.rationale);
    }
    await ana.call("submit_attempt", { p_request_id: randomUUID(), p_attempt_id: attemptId });
    const result = visible((await anaPages.open(test)).text);
    expect(result).toContain("Hasil Tes A");
    expect(result).toContain("Belum dinilai");
    expect(visible((await anaPages.open(`${unit}/tes/b`)).text)).toMatch(/Terbuka \p{L}+, \d/u);
    expect(visible((await budiPages.open(test)).text)).toContain("Mulai tes");
    expect(visible((await budiPages.open(`${unit}/tes/b`)).text)).toContain("setelah Tes A");
  });

  it("show the dashboard", async () => {
    const { status, text } = await anaPages.open("/belajar");
    expect(status).toBe(200);
    expect(visible(text)).toContain("Lanjutkan belajar");
  });

  it.each([`${unit}/9`, `${unit}/tes/z`, `${unit}/tes/abc`, `${unit}/abc`, "/belajar/P1-U404", "/belajar/P1-U404/1"])(
    "show a missing page for %s",
    async (path) => {
      expect((await anaPages.open(path)).status).toBe(404);
    },
  );
});
