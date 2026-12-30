import { RefusedError, type Refusal } from "../learning/refusals";
import type { Feedback } from "./feedback";
import type { FailureCode, FeedbackResult, WritingInput } from "./glm";
import { findTextProblem, type TextProblem } from "./text-check";

export type FeedbackReply = Readonly<
  | { ok: true; feedback: Feedback; remaining?: number }
  | { ok: false; reason: TextProblem | Refusal | "unavailable"; remaining?: number }
>;

type Started = Readonly<{ feedbackId: string; task: string; criteria: unknown; remaining: number }>;
type Steps = Readonly<{
  /** Checks consent and quotas, and counts the request. */
  start: () => Promise<Started>;
  ask: (input: WritingInput) => Promise<FeedbackResult>;
  finish: (feedbackId: string, failure: FailureCode | null) => Promise<void>;
}>;

/** The order matters: nothing is counted for an unsuitable text, and nothing is sent uncounted. */
export async function giveFeedback(text: string, steps: Steps): Promise<FeedbackReply> {
  const problem = findTextProblem(text);
  if (problem) return { ok: false, reason: problem };

  let started: Started;
  try {
    started = await steps.start();
  } catch (error) {
    if (error instanceof RefusedError) return { ok: false, reason: error.refusal };
    throw error;
  }
  const { feedbackId, task, criteria, remaining } = started;
  const result = await steps.ask({ task, criteria, text });
  try {
    await steps.finish(feedbackId, result.ok ? null : result.failure);
  } catch {
    // The learner still gets the result. The record then stays "started".
    console.error("Feedback record was not completed");
  }
  return result.ok
    ? { ok: true, feedback: result.feedback, remaining }
    : { ok: false, reason: "unavailable", remaining };
}
