"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toOutcome, type Outcome } from "./refusals";
import { callDatabase } from "./server";

/** The page reads the attempt again, so the actions return nothing. */
async function change(name: string, args: Record<string, unknown>): Promise<void> {
  await callDatabase(name, args);
  revalidatePath("/belajar", "layout");
}

export async function startAssessment(formId: number): Promise<Outcome<void>> {
  return toOutcome(change("start_attempt", { p_form_id: z.number().int().parse(formId) }));
}

const answerInput = z.object({
  attemptId: z.uuid(),
  itemVersionId: z.number().int(),
  response: z.string().max(200),
});

export async function saveAssessmentAnswer(
  input: z.infer<typeof answerInput>,
): Promise<Outcome<void>> {
  const { attemptId, itemVersionId, response } = answerInput.parse(input);
  return toOutcome(
    change("save_answer", {
      p_attempt_id: attemptId,
      p_item_version_id: itemVersionId,
      p_response: response,
    }),
  );
}

const submitInput = z.object({ requestId: z.uuid(), attemptId: z.uuid() });

export async function submitAssessment(
  input: z.infer<typeof submitInput>,
): Promise<Outcome<void>> {
  const { requestId, attemptId } = submitInput.parse(input);
  return toOutcome(change("submit_attempt", { p_request_id: requestId, p_attempt_id: attemptId }));
}
