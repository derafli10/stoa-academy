import { describe, expect, it } from "vitest";
import { id } from "../messages/id";
import { errorText, refusalOf, RefusedError, toOutcome, valueOf } from "./refusals";

describe("refusalOf", () => {
  it.each([
    [{ code: "P0001", message: "session is not open" }, "closed"],
    [{ code: "P0001", message: "unit is locked" }, "locked"],
    [{ code: "P0001", message: "review is not open" }, "reviewed"],
    [{ code: "P0001", message: "mistake is already cleared" }, "reviewed"],
    [{ code: "P0001", message: "no review item is available" }, "noReviewItem"],
    [{ code: "P0001", message: "attempt is not open" }, "submitted"],
    [{ code: "P0001", message: "form was already completed" }, "submitted"],
    [{ code: "P0001", message: "form is not available yet" }, "formClosed"],
    [{ code: "P0001", message: "feedback is off" }, "feedbackOff"],
    [{ code: "P0001", message: "consent is required" }, "feedbackConsent"],
    [{ code: "P0001", message: "feedback is already running" }, "feedbackRunning"],
    [{ code: "P0001", message: "daily feedback limit is reached" }, "feedbackLimit"],
    [{ code: "P0001", message: "feedback is busy today" }, "feedbackBusy"],
    [{ code: "P0001", message: "answer is too long" }, null],
    // Only the database's own refusals count, not a network error with the same words.
    [{ code: "", message: "unit is locked" }, null],
  ])("reads %j as %j", (error, refusal) => {
    expect(refusalOf(error)).toBe(refusal);
  });
});

describe("an outcome", () => {
  it("carries a value or a refusal from the server to the browser", async () => {
    expect(valueOf(await toOutcome(Promise.resolve(7)))).toBe(7);
    const refused = await toOutcome(Promise.reject(new RefusedError("closed")));
    expect(refused).toEqual({ ok: false, refusal: "closed" });
    expect(() => valueOf(refused)).toThrow(RefusedError);
  });

  it("does not hide other errors", async () => {
    await expect(toOutcome(Promise.reject(new Error("down")))).rejects.toThrow("down");
  });
});

describe("errorText", () => {
  it("explains a refusal", () => {
    expect(errorText(new RefusedError("closed"), "Cek koneksi")).toBe(id.player.refused.closed);
    expect(errorText(new RefusedError("locked"), "Cek koneksi")).toBe(id.player.refused.locked);
  });

  it("falls back to the connection advice for anything else", () => {
    expect(errorText(new Error("fetch failed"), "Cek koneksi")).toBe("Cek koneksi");
    expect(errorText(undefined, "Cek koneksi")).toBe("Cek koneksi");
  });
});
