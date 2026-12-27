import { expect, it } from "vitest";
import cases from "../test-cases/scoring.json";
import { scoreResponse, type AnswerKey } from "./index";

it.each(cases)("scoring: $name", ({ key, response, expected }) => {
  expect(scoreResponse(key as AnswerKey, response)).toEqual(expected);
});
