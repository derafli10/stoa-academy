import { describe, expect, it } from "vitest";
import { parseDeletionReceipt, writeDeletionReceipt } from "./deletion-receipt";

const receipt = {
  userId: "00000000-0000-4000-8000-0000000000a1",
  deletedAt: "2027-01-05T17:30:00.000Z",
  timezone: "Asia/Jakarta",
};

describe("the deletion receipt", () => {
  it("is read back from its cookie", () => {
    expect(parseDeletionReceipt(writeDeletionReceipt(receipt))).toEqual(receipt);
  });

  it.each([
    undefined,
    "",
    "{",
    "null",
    JSON.stringify({ ...receipt, userId: "<b>" }),
    JSON.stringify({ ...receipt, deletedAt: "kemarin" }),
    JSON.stringify({ ...receipt, timezone: "Mars/Base" }),
  ])("ignores %j", (value) => {
    expect(parseDeletionReceipt(value)).toBeNull();
  });
});
