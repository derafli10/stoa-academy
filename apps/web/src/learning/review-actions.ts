"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toOutcome, type Outcome } from "./refusals";
import { readReview, readReviewResult, type Review, type ReviewResult } from "./reviews";
import { callDatabase } from "./server";

/** Issues an equivalent question, or returns the one that is still open. */
export async function startReview(mistakeId: string): Promise<Outcome<Review>> {
  const input = { p_mistake_id: z.uuid().parse(mistakeId) };
  return toOutcome(callDatabase("start_review", input).then(readReview));
}

const reviewInput = z.object({
  requestId: z.uuid(),
  reviewId: z.uuid(),
  response: z.string().max(200),
});

export async function submitReview(
  input: z.infer<typeof reviewInput>,
): Promise<Outcome<ReviewResult>> {
  return toOutcome(submit(reviewInput.parse(input)));
}

async function submit({ requestId, reviewId, response }: z.infer<typeof reviewInput>) {
  const result = await callDatabase("submit_review", {
    p_request_id: requestId,
    p_review_id: reviewId,
    p_response: response,
  });
  // The dashboard and the queue show the new date.
  revalidatePath("/belajar", "layout");
  return readReviewResult(result);
}
