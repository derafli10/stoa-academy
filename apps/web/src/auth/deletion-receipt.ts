import { z } from "zod";

/**
 * Shown once an account is gone, so nothing about it can be read from the database any more.
 * The cookie lives for a short time on the device that was used and holds no name or email.
 */
export const receiptCookie = "stoa-deleted";
export const receiptMinutes = 10;

const isTimezone = (value: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};
const receiptSchema = z.object({
  userId: z.uuid(),
  deletedAt: z.iso.datetime(),
  timezone: z.string().refine(isTimezone),
});
export type DeletionReceipt = z.infer<typeof receiptSchema>;

export const writeDeletionReceipt = (receipt: DeletionReceipt) => JSON.stringify(receipt);

export function parseDeletionReceipt(value: string | undefined): DeletionReceipt | null {
  try {
    return receiptSchema.parse(JSON.parse(value ?? ""));
  } catch {
    return null;
  }
}
