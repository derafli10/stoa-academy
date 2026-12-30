import { describe, expect, it } from "vitest";
import { readFeedback } from "./feedback";

const text = "Bipo wake up at six.  Then he's charging his battery.";
const answer = {
  strength: "Urutan kegiatannya mudah diikuti.",
  improvements: [{ quote: "Bipo wake up", hint: "Periksa akhiran kata kerja untuk he." }],
  nextStep: "Baca lagi setiap kata kerja.",
};

describe("readFeedback", () => {
  it("accepts an answer that follows the rules", () => {
    expect(readFeedback(answer, text)).toEqual(answer);
  });

  it("allows an improvement about something that is missing", () => {
    const missing = { ...answer, improvements: [{ quote: "", hint: "Tambahkan penanda waktu." }] };
    expect(readFeedback(missing, text)).toEqual(missing);
  });

  it("compares quotations without regard to case, spaces and quotation marks", () => {
    const quote = "six. then he’s charging";
    expect(
      readFeedback({ ...answer, improvements: [{ quote, hint: "Pakai bentuk biasa." }] }, text),
    ).not.toBeNull();
  });

  it.each([
    ["no object", "text"],
    ["a missing part", { ...answer, nextStep: undefined }],
    ["an empty part", { ...answer, strength: "  " }],
    ["an extra part", { ...answer, rating: 3 }],
    ["no improvement", { ...answer, improvements: [] }],
    ["three improvements", { ...answer, improvements: Array(3).fill(answer.improvements[0]) }],
    ["a long part", { ...answer, strength: "a".repeat(401) }],
    ["an invented quotation", { ...answer, improvements: [{ quote: "Bipo sleeps", hint: "x" }] }],
    ["a link", { ...answer, nextStep: "Buka www.example.test untuk belajar." }],
    ["a band", { ...answer, strength: "Tulisanmu setara band 6." }],
    ["a level", { ...answer, strength: "Tulisanmu sudah B1." }],
    ["a score", { ...answer, nextStep: "Skor kamu bisa naik." }],
    ["a fraction", { ...answer, strength: "Bagus, 7/10." }],
    ["a percentage", { ...answer, strength: "Sudah 80% benar." }],
  ])("refuses %s", (_name, refused) => {
    expect(readFeedback(refused, text)).toBeNull();
  });
});
