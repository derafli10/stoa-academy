import { describe, expect, it } from "vitest";
import patternCases from "../test-cases/error-patterns.json";
import transitionCases from "../test-cases/mistake-transitions.json";
import {
  applyReview,
  findErrorPattern,
  isDue,
  recordError,
  type DiagnosableItem,
  type MistakeState,
} from "./index";

type JsonState = (typeof transitionCases)[number]["expected"];

const toDate = (value: string | null) => (value === null ? null : new Date(value));
const toState = (state: JsonState) =>
  ({
    ...state,
    nextReviewAt: toDate(state.nextReviewAt),
    masteredAt: toDate(state.masteredAt),
    lastSeenAt: new Date(state.lastSeenAt),
  }) as MistakeState;

describe("mistake transitions", () => {
  it.each(transitionCases)("$name", (testCase) => {
    const now = new Date(testCase.now);
    const state = testCase.state === null ? null : toState(testCase.state);
    let next: MistakeState;
    if (testCase.event === "error") {
      next = recordError(state, now);
    } else {
      if (state === null || testCase.isCorrect === undefined) throw new Error("Incomplete case");
      next = applyReview(state, testCase.isCorrect, now);
    }
    expect(next).toEqual(toState(testCase.expected));
  });
});

describe("isDue", () => {
  const scheduled = new Date("2026-03-01T23:30:00.000Z");
  const state: MistakeState = {
    stage: 1,
    wrongCount: 1,
    nextReviewAt: scheduled,
    masteredAt: null,
    lastSeenAt: scheduled,
  };

  it("is due exactly at the scheduled time", () => {
    expect(isDue(state, scheduled)).toBe(true);
  });

  it("never lists a cleared mistake", () => {
    const cleared: MistakeState = { ...state, stage: 4, nextReviewAt: null, masteredAt: scheduled };
    expect(isDue(cleared, new Date("2030-01-01T00:00:00.000Z"))).toBe(false);
  });
});

describe("error patterns", () => {
  it.each(patternCases)("$name", ({ item, response, expected }) => {
    expect(findErrorPattern(item as DiagnosableItem, response)).toEqual(expected);
  });

  it("does not map an inherited object property to a pattern", () => {
    const item = patternCases[0]?.item as DiagnosableItem;
    expect(findErrorPattern(item, "constructor")).toBeNull();
  });
});
