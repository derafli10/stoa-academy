import { describe, expect, it } from "vitest";
import { correctSentence } from "./correction";

describe("correctSentence", () => {
  it("puts the answer and its correction in place of the gap", () => {
    expect(correctSentence("Zorp ___ his lamp.", "clean", ["cleans"])).toEqual({
      before: "Zorp ",
      wrong: "clean",
      right: "cleans",
      after: " his lamp.",
    });
  });

  it("shows every accepted answer", () => {
    expect(correctSentence("Zorp ___.", "sing", ["sings", "is singing"])?.right).toBe(
      "sings / is singing",
    );
  });

  it("has nothing to correct without one gap, an answer and a known correct answer", () => {
    expect(correctSentence("Where is Zorp?", "Here", ["There"])).toBeNull();
    expect(correctSentence("___ and ___", "a", ["b"])).toBeNull();
    expect(correctSentence("Zorp ___.", "  ", ["sings"])).toBeNull();
    expect(correctSentence("Zorp ___.", "sing", [])).toBeNull();
  });
});
