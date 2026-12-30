import { describe, expect, it } from "vitest";
import {
  type Assessment,
  firstOpenSection,
  openTest,
  readAssessments,
  readAttempt,
  readAttemptResult,
} from "./assessment";

const attemptId = "00000000-0000-4000-8000-000000000001";
const text = { kind: "text", body: { text: "Zorps." }, isScorable: true };
const silent = { kind: "audio", body: {}, isScorable: false, assetPath: null };
const recorded = { kind: "audio", body: {}, isScorable: true, assetPath: "FAKE/v1.mp3" };
const item = (itemVersionId: number, domain: string, more: object = {}) => ({
  itemVersionId,
  position: itemVersionId,
  domain,
  responseType: "choice",
  prompt: { stem: `Zorp ${itemVersionId} ___`, options: [{ code: "a", text: "flim" }, { code: "b", text: "flims" }] },
  maxPoints: 1,
  stimulus: null as object | null,
  response: null as string | null,
  ...more,
});

describe("readAssessments", () => {
  it("accepts the list from the database and refuses unknown data", () => {
    const entry = {
      formId: 1,
      form: "A",
      status: "completed",
      questionCount: 8,
      opensAt: null,
      attemptId,
      rawScore: 3,
      maxScore: 7,
    };
    expect(readAssessments([entry])).toEqual([entry]);
    expect(() => readAssessments([{ ...entry, status: "passed" }])).toThrow();
  });
});

describe("openTest", () => {
  const forms = (...statuses: Assessment["status"][]) =>
    statuses.map((status, index) => ({ form: "AB".charAt(index), status }) as Assessment);

  it("is the test that can be opened now, a started one first", () => {
    expect(openTest(forms("completed", "not_started"))?.form).toBe("B");
    expect(openTest(forms("not_started", "in_progress"))?.form).toBe("B");
  });

  it("is nothing when the tests are sent, locked or missing", () => {
    expect(openTest(forms("completed", "completed"))).toBeUndefined();
    expect(openTest(forms("completed", "locked"))).toBeUndefined();
    expect(openTest([])).toBeUndefined();
  });
});

describe("readAttempt", () => {
  it("groups neighbouring questions that share a domain and a text", () => {
    const { sections } = readAttempt({
      attemptId,
      items: [
        item(1, "LIS", { stimulus: silent }),
        item(2, "REA", { stimulus: { id: 5, ...text } }),
        item(3, "REA", { stimulus: { id: 5, ...text }, response: "b" }),
        item(4, "REA", { stimulus: { id: 6, ...text, body: { text: "Blips." } } }),
        item(5, "GRA"),
      ],
    });
    expect(
      sections.map(({ domain, passage, isScorable, questions }) => [
        domain,
        passage,
        isScorable,
        questions.map(({ itemVersionId, response }) => [itemVersionId, response]),
      ]),
    ).toEqual([
      ["LIS", undefined, false, [[1, ""]]],
      ["REA", "Zorps.", true, [[2, ""], [3, "b"]]],
      ["REA", "Blips.", true, [[4, ""]]],
      ["GRA", undefined, true, [[5, ""]]],
    ]);
  });

  it("gives each recording its own section with questions", () => {
    const { sections } = readAttempt({
      attemptId,
      items: [
        item(1, "LIS", { stimulus: recorded }),
        item(2, "LIS", { stimulus: recorded }),
        item(3, "LIS", { stimulus: { ...recorded, assetPath: "FAKE/v2.mp3" } }),
        item(4, "LIS", { stimulus: silent }),
      ],
    });
    expect(
      sections.map(({ recording, isScorable, questions }) => [recording, isScorable, questions.length]),
    ).toEqual([
      ["FAKE/v1.mp3", true, 2],
      ["FAKE/v2.mp3", true, 1],
      [undefined, false, 1],
    ]);
  });

  it("refuses what the screen cannot show yet", () => {
    const read = (more: object) => () =>
      readAttempt({ attemptId, items: [item(1, "LIS", more)] });
    expect(read({ stimulus: { ...silent, isScorable: true } })).toThrow();
    expect(read({ responseType: "writing" })).toThrow();
  });
});

describe("firstOpenSection", () => {
  const sections = (...responses: (string | null)[]) =>
    readAttempt({
      attemptId,
      items: [
        item(1, "LIS", { stimulus: silent }),
        item(2, "REA", { response: responses[0] }),
        item(3, "GRA", { response: responses[1] }),
      ],
    }).sections;

  it("starts at the beginning, then continues at the first question without an answer", () => {
    expect(firstOpenSection(sections(null, null))).toBe(0);
    expect(firstOpenSection(sections("a", null))).toBe(2);
    expect(firstOpenSection(sections("a", "b"))).toBe(3);
  });
});

describe("readAttemptResult", () => {
  const scored = (id: number, domain: string, more: object = {}) =>
    item(id, domain, {
      response: "a",
      status: "answered",
      isCorrect: false,
      awardedPoints: 0,
      correctAnswers: ["b"],
      rationale: "Because.",
      ...more,
    });
  const omitted = { response: null, status: "omitted", isCorrect: null };

  it("gives a score per domain and never turns missing evidence into zero", () => {
    const { rawScore, maxScore, domains } = readAttemptResult({
      attemptId,
      rawScore: 1,
      maxScore: 4,
      items: [
        scored(1, "LIS", { stimulus: silent, status: "not_scorable", isCorrect: null }),
        scored(2, "GRA", { isCorrect: true, awardedPoints: 1 }),
        scored(3, "GRA"),
        scored(4, "GRA", omitted),
        scored(5, "VOC", omitted),
      ],
    });
    expect([rawScore, maxScore]).toEqual([1, 4]);
    expect(domains.map(({ domain, score, reason }) => [domain, score, reason])).toEqual([
      ["LIS", null, "noRecording"],
      ["GRA", { correct: 1, total: 3 }, null],
      ["VOC", null, "noAnswer"],
    ]);
  });

  it("shows option texts instead of codes, and no unscorable question", () => {
    const { domains } = readAttemptResult({
      attemptId,
      rawScore: 0,
      maxScore: 1,
      items: [
        scored(1, "LIS", { stimulus: silent, status: "not_scorable", isCorrect: null }),
        scored(2, "GRA"),
        scored(3, "GRA", omitted),
      ],
    });
    expect(domains[0]?.questions).toEqual([]);
    expect(domains[1]?.questions).toMatchObject([
      { response: "flim", correctAnswers: ["flims"], isCorrect: false, rationale: "Because." },
      { response: null },
    ]);
  });

  it("shows the recording and its script when Listening is scored", () => {
    const heard = { stimulus: recorded, transcript: "Zorp blip." };
    const read = (more: object = {}) =>
      readAttemptResult({
        attemptId,
        rawScore: 0,
        maxScore: 2,
        items: [scored(1, "LIS", { ...heard, ...more }), scored(2, "LIS", { ...heard, ...more })],
      }).domains;
    expect(read()).toMatchObject([
      {
        score: { correct: 0, total: 2 },
        reason: null,
        recordings: [{ assetPath: "FAKE/v1.mp3", script: "Zorp blip." }],
      },
    ]);
    expect(read(omitted)).toMatchObject([{ score: null, reason: "noAnswer" }]);
  });

  it("does not pass on the script of a recording that was not scored", () => {
    const { domains } = readAttemptResult({
      attemptId,
      rawScore: 0,
      maxScore: 0,
      items: [
        scored(1, "LIS", { stimulus: silent, transcript: "Zorp blip.", status: "not_scorable" }),
      ],
    });
    expect(domains).toMatchObject([{ recordings: [] }]);
    expect(JSON.stringify(domains)).not.toContain("Zorp blip.");
  });
});
