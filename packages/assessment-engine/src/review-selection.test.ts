import { expect, it } from "vitest";
import cases from "../test-cases/review-selection.json";
import { selectReviewItem } from "./index";

it.each(cases)("review selection: $name", ({ pool, seenAt, openElsewhere, expected }) => {
  const seen = new Map(Object.entries(seenAt).map(([key, time]) => [key, new Date(time)]));
  expect(
    selectReviewItem({ pool, seenAt: seen, openElsewhere: new Set(openElsewhere) }),
  ).toEqual(expected);
});
