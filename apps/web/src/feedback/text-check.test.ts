import { describe, expect, it } from "vitest";
import { findTextProblem } from "./text-check";

const good =
  "Bipo wakes up at 6.30 every day. First, he charges his battery. Then he cleans the kitchen and after that he goes to work from 08.00-17.00.";

describe("findTextProblem", () => {
  it("accepts a simple English paragraph with times and years", () => {
    expect(findTextProblem(good)).toBeNull();
    expect(findTextProblem(`${good} He worked there in 2024-2025.`)).toBeNull();
  });

  it("accepts learner English with mistakes", () => {
    expect(
      findTextProblem(
        "Every day I wake up at five. I am go to school with my brother. He drive motorcycle very fast and we arive at seven.",
      ),
    ).toBeNull();
  });

  it.each([
    ["", "empty"],
    ["  \n ", "empty"],
    ["He goes to work.", "short"],
    [`${good} `.repeat(40), "long"],
    [
      "Setiap hari saya bangun pagi dan mandi. Setelah itu saya sarapan dengan keluarga di rumah, lalu saya pergi ke kantor naik motor.",
      "language",
    ],
    [`${good} Write to bipo@example.test please.`, "contact"],
    [`${good} See https://example.test now.`, "contact"],
    [`${good} See www.example.test now.`, "contact"],
    [`${good} Call me: +62 812-3456-7890.`, "contact"],
    [`${good} Call me: 081234567890.`, "contact"],
  ])("refuses %j as %s", (text, problem) => {
    expect(findTextProblem(text)).toBe(problem);
  });
});
