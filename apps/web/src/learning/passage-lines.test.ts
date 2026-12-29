import { describe, expect, it } from "vitest";
import { passageLines } from "./passage-lines";

describe("passageLines", () => {
  it("keeps every line of a notice apart", () => {
    expect(passageLines("ZORP CLUB.\nCome at nine.\nBring a lamp.")).toEqual([
      "ZORP CLUB.",
      "Come at nine.",
      "Bring a lamp.",
    ]);
  });

  it("leaves a text without line breaks whole", () => {
    expect(passageLines("Zorp sings. Zorp sleeps.")).toEqual(["Zorp sings. Zorp sleeps."]);
  });

  it("ignores empty lines and Windows line endings", () => {
    expect(passageLines("Zorp sings.\r\n\r\n  \nZorp sleeps.\n")).toEqual([
      "Zorp sings.",
      "Zorp sleeps.",
    ]);
  });
});
