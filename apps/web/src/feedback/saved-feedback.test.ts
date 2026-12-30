import { describe, expect, it } from "vitest";
import { withoutLearner } from "../learning/drafts";
import { readSavedFeedback, withDraft, withFeedback } from "./saved-feedback";

const feedback = {
  strength: "Jelas.",
  improvements: [{ quote: "", hint: "Tambahkan jam." }],
  nextStep: "Baca lagi.",
};

describe("feedback in the browser", () => {
  it("is kept with the text that it is about", () => {
    const drafts = withFeedback({ "ana/1/write": "Hello" }, "ana/1/write", "Hello", feedback);
    expect(readSavedFeedback(drafts, "ana/1/write")).toEqual({ text: "Hello", feedback });
    const edited = withDraft(drafts, "ana/1/write", "Hello you");
    expect(readSavedFeedback(edited, "ana/1/write")?.text).toBe("Hello");
  });

  it("disappears with the text, and with the learner", () => {
    const drafts = withFeedback({ "ana/1/write": "Hello" }, "ana/1/write", "Hello", feedback);
    expect(withDraft(drafts, "ana/1/write", "")).toEqual({});
    expect(withoutLearner(drafts, "ana")).toEqual({});
  });

  it("does not bring back a text that was deleted while waiting", () => {
    expect(withFeedback({}, "ana/1/write", "Hello", feedback)).toEqual({});
  });

  it("is ignored when it is missing or damaged", () => {
    expect(readSavedFeedback({}, "ana/1/write")).toBeNull();
    expect(readSavedFeedback({ "ana/1/write/feedback": "{" }, "ana/1/write")).toBeNull();
    expect(readSavedFeedback({ "ana/1/write/feedback": "{}" }, "ana/1/write")).toBeNull();
  });
});
