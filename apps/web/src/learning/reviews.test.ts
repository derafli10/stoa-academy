import { describe, expect, it } from "vitest";
import { hasDueReview, readReview, readReviewQueue, readReviewResult } from "./reviews";

const now = new Date("2026-03-02T10:00:00Z");
const row = (id: string, next_review_at: string, label = "Fake pattern") => ({
  id,
  review_stage: 1,
  next_review_at,
  error_patterns: { label },
});
const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const third = "00000000-0000-4000-8000-000000000003";

describe("readReviewQueue", () => {
  it("splits due mistakes from later ones, oldest first", () => {
    const rows = [
      row(first, "2026-03-03T10:00:00+00:00", "Later"),
      row(second, "2026-03-02T10:00:00+00:00"),
      row(third, "2026-03-01T10:00:00.123456+00:00"),
    ];
    expect(readReviewQueue(rows, now)).toEqual({
      due: [
        { mistakeId: third, label: "Fake pattern" },
        { mistakeId: second, label: "Fake pattern" },
      ],
      upcoming: [{ mistakeId: first, label: "Later", nextAt: "2026-03-03T10:00:00+00:00" }],
    });
  });

  it("is empty without mistakes and refuses unknown data", () => {
    expect(readReviewQueue([], now)).toEqual({ due: [], upcoming: [] });
    expect(() => readReviewQueue([{ id: first }], now)).toThrow();
  });
});

describe("hasDueReview", () => {
  it.each([
    [null, false],
    ["2026-03-02T10:00:01+00:00", false],
    ["2026-03-02T10:00:00+00:00", true],
    ["2026-02-01T10:00:00+00:00", true],
  ])("for the nearest date %j is %j", (nextAt, expected) => {
    expect(hasDueReview(nextAt, now)).toBe(expected);
  });
});

const stored = {
  reviewId: first,
  itemVersionId: 5,
  responseType: "choice",
  prompt: { stem: "Zorp ___ blip", options: [{ code: "b", text: "flims" }] },
  maxPoints: 1,
  stimulus: null,
  isRepeat: false,
};

describe("readReview", () => {
  it("gives the question that the screen shows", () => {
    expect(readReview(stored)).toEqual({
      reviewId: first,
      question: {
        itemKey: first,
        instruction: "",
        instructionTranslation: "",
        stem: "Zorp ___ blip",
        options: [{ code: "b", text: "flims" }],
      },
    });
  });

  it("includes the reading text when there is one", () => {
    const review = readReview({ ...stored, stimulus: { kind: "text", body: { text: "Zorps." } } });
    expect(review.passage).toBe("Zorps.");
  });

  it("refuses a question it cannot show", () => {
    expect(() => readReview({ ...stored, stimulus: { kind: "audio", body: {} } })).toThrow();
  });
});

describe("readReviewResult", () => {
  it("keeps the next date, or null when the mistake is cleared", () => {
    const result = {
      isCorrect: true,
      correctAnswers: ["b"],
      rationale: "Because.",
      nextReviewAt: null,
    };
    expect(readReviewResult({ ...result, stage: 4, counted: true })).toEqual(result);
  });
});
