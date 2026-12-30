"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sampleUnit } from "../learning/sample-lessons";
import { callDatabase } from "../learning/server";
import { feedbackAccess } from "./access";
import { consentVersion } from "./consent";
import { giveFeedback, type FeedbackReply } from "./give-feedback";
import { askGlm, glm } from "./glm";
import { findTextProblem } from "./text-check";

const off: FeedbackReply = { ok: false, reason: "feedbackOff" };
const apiKey = () => process.env.OPENROUTER_API_KEY ?? "";
/** Longer than the field allows, so a long text gets a clear answer instead of an error. */
const writing = z.string().max(20_000);

export async function agreeToFeedback(): Promise<void> {
  if (!feedbackAccess(process.env).learners) throw new Error("Feedback is off");
  await callDatabase("set_consent", {
    p_purpose: "ai_feedback",
    p_granted: true,
    p_policy_version: consentVersion,
  });
}

/** Always possible, also while the feature is off. */
export async function withdrawFeedbackConsent(): Promise<void> {
  await callDatabase("set_consent", {
    p_purpose: "ai_feedback",
    p_granted: false,
    p_policy_version: consentVersion,
  });
  revalidatePath("/akun");
  revalidatePath("/belajar", "layout");
}

const requestInput = z.object({
  runId: z.uuid(),
  itemVersionId: z.number().int(),
  text: writing,
});
const startedSchema = z.object({
  feedbackId: z.uuid(),
  task: z.string(),
  criteria: z.unknown(),
  remaining: z.number().int(),
});

export async function requestFeedback(
  input: z.infer<typeof requestInput>,
): Promise<FeedbackReply> {
  const { runId, itemVersionId, text } = requestInput.parse(input);
  if (!feedbackAccess(process.env).learners) return off;
  return giveFeedback(text, {
    start: async () =>
      startedSchema.parse(
        await callDatabase("start_writing_feedback", {
          p_session_progress_id: runId,
          p_item_version_id: itemVersionId,
          p_consent_version: consentVersion,
          p_provider: glm.provider,
          p_model: glm.model,
          p_prompt_version: glm.promptVersion,
        }),
      ),
    ask: (writingInput) => askGlm(apiKey(), writingInput),
    finish: async (feedbackId, failure) => {
      await callDatabase("finish_writing_feedback", {
        p_feedback_id: feedbackId,
        p_failure_code: failure,
      });
    },
  });
}

const sampleInput = z.object({ sessionKey: z.string(), blockKey: z.string(), text: writing });
const sampleCriteria = ["content", "sequence", "vocabulary", "sentences"];

/** For development and demos with the invented sample unit. It has no account and stores nothing. */
export async function requestSampleFeedback(
  input: z.infer<typeof sampleInput>,
): Promise<FeedbackReply> {
  const { sessionKey, blockKey, text } = sampleInput.parse(input);
  if (!feedbackAccess(process.env).sample) return off;
  const block = sampleUnit.sessions
    .find((session) => session.sessionKey === sessionKey)
    ?.blocks.find(({ key }) => key === blockKey);
  if (block?.type !== "writing") throw new Error("Unknown writing task");
  const problem = findTextProblem(text);
  if (problem) return { ok: false, reason: problem };
  const result = await askGlm(apiKey(), { task: block.prompt, criteria: sampleCriteria, text });
  return result.ok ? result : { ok: false, reason: "unavailable" };
}
