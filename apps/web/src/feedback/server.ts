import "server-only";
import { z } from "zod";
import { callDatabase, orUnknown } from "../learning/server";
import { feedbackAccess } from "./access";
import { consentVersion } from "./consent";

const statusSchema = z.object({
  enabled: z.boolean(),
  consented: z.boolean(),
  remaining: z.number().int(),
});
export type FeedbackOffer = Readonly<{ consented: boolean; remaining: number }>;

/** Null when this learner cannot ask for feedback here. The database is asked only if it can. */
export async function getFeedbackOffer(): Promise<FeedbackOffer | null> {
  if (!feedbackAccess(process.env).learners) return null;
  const stored = await orUnknown(
    callDatabase("get_writing_feedback_status", { p_consent_version: consentVersion }),
  );
  if (stored === null) return null;
  const { enabled, ...offer } = statusSchema.parse(stored);
  return enabled ? offer : null;
}
