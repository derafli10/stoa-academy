import { describe, expect, it } from "vitest";
import { draftKey, withoutLearner } from "./drafts";

describe("withoutLearner", () => {
  it("removes the drafts of one learner and keeps those of others", () => {
    const own = draftKey("ana", 1, "write");
    const other = draftKey("anabel", 1, "write");
    expect(withoutLearner({ [own]: "x", [other]: "y" }, "ana")).toEqual({ [other]: "y" });
  });
});
