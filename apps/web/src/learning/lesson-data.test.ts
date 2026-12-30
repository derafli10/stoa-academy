import { describe, expect, it } from "vitest";
import { readLesson } from "./lesson-data";
import { sampleBundle } from "./sample-bundle";
import { sampleUnit } from "./sample-lessons";

type Item = (typeof sampleBundle.items)[number];

/** Builds what the database function get_session returns for a published sample session. */
function stored(number: number, run: object | null = null) {
  const session = sampleBundle.sessions[number - 1];
  if (!session) throw new Error("No such sample session");
  const items = session.items.map(({ itemKey }, index) => {
    const item = sampleBundle.items.find((entry) => entry.itemKey === itemKey) as Item;
    const stimulus = sampleBundle.stimuli.find(
      ({ stimulusKey }) => stimulusKey === item.stimulus?.stimulusKey,
    );
    return {
      itemKey,
      itemVersionId: 100 + index,
      responseType: item.responseType,
      prompt: item.prompt,
      passage: stimulus && "text" in stimulus.body ? stimulus.body.text : null,
    };
  });
  return { sessionId: 7, payload: session.payload, hasNext: number < 5, items, run };
}

describe("a lesson from the database", () => {
  it.each([1, 2, 3, 4, 5])("shows sample session %i exactly like the sample page", (number) => {
    const { session, sessionId, hasNext } = readLesson(stored(number), number);
    expect(session).toEqual({ ...sampleUnit.sessions[number - 1], sessionKey: "7" });
    expect(sessionId).toBe(7);
    expect(hasNext).toBe(number < 5);
  });

  it("maps each question to the version that must be answered", () => {
    expect(readLesson(stored(2), 2).itemVersions).toEqual({
      "STOA-P1-U099-S02-QST-001": 100,
      "STOA-P1-U099-S02-QST-002": 101,
    });
  });

  it("maps each writing task to the version that feedback is about", () => {
    expect(readLesson(stored(5), 5).writingVersions).toEqual({ write: 100 });
    expect(readLesson(stored(2), 2).writingVersions).toEqual({});
  });

  const run = {
    id: "9b2f6a52-6f5e-4f0e-9d52-0d6a3f5f1c11",
    status: "in_progress",
    lastBlockKey: "tip",
    reflection: null,
    answers: [
      {
        itemVersionId: 100,
        response: "a",
        isCorrect: true,
        tries: 2,
        correctAnswers: ["a"],
        rationale: "Because.",
      },
    ],
  };

  it("resumes at the saved step and shows answers as text, not codes", () => {
    expect(readLesson(stored(1, run), 1).run).toEqual({
      id: run.id,
      saved: {
        status: "in_progress",
        step: 3,
        reflection: "",
        answers: {
          "STOA-P1-U099-S01-QST-001": {
            response: "a",
            isCorrect: true,
            tries: 2,
            correctAnswers: ["unplug"],
            rationale: "Because.",
          },
        },
      },
    });
  });

  it.each([
    [null, 0],
    ["finish", 5],
    ["removed-block", 0],
  ])("opens position %j at step %i", (lastBlockKey, step) => {
    expect(readLesson(stored(1, { ...run, lastBlockKey }), 1).run?.saved.step).toBe(step);
  });

  it("refuses a lesson whose question is missing", () => {
    const lesson = stored(1);
    expect(() => readLesson({ ...lesson, items: [] }, 1)).toThrow("STOA-P1-U099-S01-QST-001");
  });

  it("refuses content that does not match the agreed form", () => {
    const lesson = stored(1);
    expect(() =>
      readLesson({ ...lesson, payload: { ...lesson.payload, blocks: [{ type: "video" }] } }, 1),
    ).toThrow();
  });
});

describe("the sample bundle", () => {
  it("matches the file that can be published to a development project", async () => {
    await expect(`${JSON.stringify(sampleBundle, null, 2)}\n`).toMatchFileSnapshot(
      "../../../../content/sample/bundle.json",
    );
  });
});
