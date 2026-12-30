import { describe, expect, it, vi } from "vitest";
import { RefusedError } from "../learning/refusals";
import type { FeedbackResult } from "./glm";
import { giveFeedback } from "./give-feedback";

const text =
  "Bipo wakes up at six every day. First, he charges his battery. Then he cleans the kitchen and goes to work by bus.";
const feedback = {
  strength: "Jelas.",
  improvements: [{ quote: "", hint: "Tambahkan jam." }],
  nextStep: "Baca lagi.",
};
const steps = (result: FeedbackResult = { ok: true, feedback }) => ({
  start: vi.fn(() =>
    Promise.resolve({ feedbackId: "1", task: "Write.", criteria: [], remaining: 2 }),
  ),
  ask: vi.fn(() => Promise.resolve(result)),
  finish: vi.fn(() => Promise.resolve()),
});

describe("giveFeedback", () => {
  it("reserves a request, asks once and records the end", async () => {
    const run = steps();
    expect(await giveFeedback(text, run)).toEqual({ ok: true, feedback, remaining: 2 });
    expect(run.ask).toHaveBeenCalledExactlyOnceWith({ task: "Write.", criteria: [], text });
    expect(run.finish).toHaveBeenCalledExactlyOnceWith("1", null);
  });

  it("neither counts nor sends a text that fails the check", async () => {
    const run = steps();
    expect(await giveFeedback("Too short.", run)).toEqual({ ok: false, reason: "short" });
    expect(run.start).not.toHaveBeenCalled();
    expect(run.ask).not.toHaveBeenCalled();
  });

  it("sends nothing when the database refuses", async () => {
    const run = { ...steps(), start: () => Promise.reject(new RefusedError("feedbackConsent")) };
    expect(await giveFeedback(text, run)).toEqual({ ok: false, reason: "feedbackConsent" });
    expect(run.ask).not.toHaveBeenCalled();
  });

  it("records a failure and points to the checklist", async () => {
    const run = steps({ ok: false, failure: "timeout" });
    expect(await giveFeedback(text, run)).toEqual({
      ok: false,
      reason: "unavailable",
      remaining: 2,
    });
    expect(run.finish).toHaveBeenCalledExactlyOnceWith("1", "timeout");
  });

  it("still gives the feedback when the record cannot be saved, and logs no text", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const run = { ...steps(), finish: () => Promise.reject(new Error(text)) };
    expect(await giveFeedback(text, run)).toMatchObject({ ok: true });
    expect(JSON.stringify(log.mock.calls)).not.toContain("Bipo");
    log.mockRestore();
  });
});
