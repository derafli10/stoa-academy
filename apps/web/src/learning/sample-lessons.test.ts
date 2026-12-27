import { contentKeySchema } from "@stoa/shared-types";
import { describe, expect, it } from "vitest";
import { checkSampleAnswer, sampleItems, sampleUnit } from "./sample-lessons";

const quizzes = sampleUnit.sessions.flatMap(({ blocks }) =>
  blocks.flatMap((block) => (block.type === "quiz" ? [block.question] : [])),
);

describe("sample lessons", () => {
  it("have five sessions with unique steps", () => {
    expect(sampleUnit.sessions).toHaveLength(5);
    for (const { blocks } of sampleUnit.sessions) {
      expect(new Set(blocks.map(({ key }) => key)).size).toBe(blocks.length);
    }
  });

  it("use valid keys in a unit code that no real unit uses", () => {
    expect(quizzes.length).toBeGreaterThan(5);
    expect(new Set(quizzes.map(({ itemKey }) => itemKey)).size).toBe(quizzes.length);
    for (const { itemKey } of quizzes) {
      expect(contentKeySchema.safeParse(itemKey).success, itemKey).toBe(true);
      expect(itemKey).toContain("-U099-");
    }
  });

  it("send no answer key or explanation to the browser", () => {
    const sent = JSON.stringify(sampleUnit);
    for (const { rationale } of Object.values(sampleItems)) expect(sent).not.toContain(rationale);
    expect(sent).not.toMatch(/correctOption|acceptedAnswers|rationale|errorMap/);
  });

  it.each(quizzes)("can be answered: $itemKey", ({ itemKey, options }) => {
    const item = sampleItems[itemKey];
    if (!item) throw new Error("The question has no key");
    const answer =
      item.key.type === "choice" ? item.key.correctOption : (item.key.acceptedAnswers[0] ?? "");
    expect(checkSampleAnswer(itemKey, answer)).toMatchObject({ isCorrect: true, isMistake: false });
    for (const wrong of Object.keys(item.errorMap)) {
      if (options) expect(options.map(({ code }) => code)).toContain(wrong);
      expect(checkSampleAnswer(itemKey, wrong)).toMatchObject({ isCorrect: false, isMistake: true });
    }
  });

  it("show the text of the correct option, not its code", () => {
    const choice = quizzes.find(({ options }) => options);
    const result = checkSampleAnswer(choice?.itemKey ?? "", "zzz");
    expect(choice?.options?.map(({ text }) => text)).toContain(result.correctAnswers[0]);
  });

  it.each([
    ["an unknown question", "STOA-P1-U099-S01-QST-999", "a"],
    ["an inherited property", "constructor", "a"],
    ["an empty answer", quizzes[0]?.itemKey, "  "],
    ["a very long answer", quizzes[0]?.itemKey, "x".repeat(201)],
    ["a value that is not text", quizzes[0]?.itemKey, { a: 1 }],
  ])("refuse %s", (_name, itemKey, response) => {
    expect(() => checkSampleAnswer(itemKey, response)).toThrow();
  });
});
