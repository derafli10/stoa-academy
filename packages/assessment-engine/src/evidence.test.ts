import { expect, it } from "vitest";
import cases from "../test-cases/outcome-evidence.json";
import { summariseOutcomes, type ScoredResponse } from "./index";

it.each(cases)("outcome evidence: $name", ({ outcomeKeys, responses, expected }) => {
  expect(summariseOutcomes(outcomeKeys, responses as ScoredResponse[])).toEqual(expected);
});

it("rejects a response for an outcome outside the assessment", () => {
  const response: ScoredResponse = {
    outcomeKey: "LO-P1-VOC-01",
    status: "answered",
    awardedPoints: 1,
    maxPoints: 1,
  };
  expect(() => summariseOutcomes(["LO-P1-GRA-01"], [response])).toThrow("LO-P1-VOC-01");
});
