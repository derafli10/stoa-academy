import { z } from "zod";
import type { Question } from "./lesson";
import { promptSchema, toQuestion } from "./lesson-data";

const queueSchema = z.array(
  z.object({
    id: z.uuid(),
    next_review_at: z.string(),
    error_patterns: z.object({ label: z.string() }),
  }),
);

export type DueMistake = Readonly<{ mistakeId: string; label: string }>;
export type UpcomingMistake = DueMistake & Readonly<{ nextAt: string }>;
export type ReviewQueue = Readonly<{
  due: readonly DueMistake[];
  upcoming: readonly UpcomingMistake[];
}>;

export const hasDueReview = (nextAt: string | null, now = new Date()): boolean =>
  nextAt !== null && new Date(nextAt) <= now;

/** Sorts the learner's open mistakes. The database checks again whether a review counts. */
export function readReviewQueue(rows: unknown, now = new Date()): ReviewQueue {
  const mistakes = queueSchema
    .parse(rows)
    .map((row) => ({
      mistakeId: row.id,
      label: row.error_patterns.label,
      nextAt: row.next_review_at,
    }))
    .sort((a, b) => new Date(a.nextAt).getTime() - new Date(b.nextAt).getTime());
  return {
    due: mistakes
      .filter(({ nextAt }) => hasDueReview(nextAt, now))
      .map(({ mistakeId, label }) => ({ mistakeId, label })),
    upcoming: mistakes.filter(({ nextAt }) => !hasDueReview(nextAt, now)),
  };
}

const reviewSchema = z.object({
  reviewId: z.uuid(),
  prompt: promptSchema,
  // Reviews are Grammar questions. A reading text is possible, audio is not.
  stimulus: z.object({ kind: z.literal("text"), body: z.object({ text: z.string() }) }).nullable(),
});

export type Review = Readonly<{ reviewId: string; question: Question; passage?: string }>;

/** Checks the result of the database function start_review. */
export function readReview(stored: unknown): Review {
  const { reviewId, prompt, stimulus } = reviewSchema.parse(stored);
  return {
    reviewId,
    question: toQuestion(reviewId, prompt),
    ...(stimulus && { passage: stimulus.body.text }),
  };
}

const resultSchema = z.object({
  isCorrect: z.boolean(),
  correctAnswers: z.array(z.string()),
  rationale: z.string(),
  /** Null when the mistake is cleared. */
  nextReviewAt: z.string().nullable(),
});
export type ReviewResult = z.infer<typeof resultSchema>;

/** Checks the result of the database function submit_review. */
export const readReviewResult = (stored: unknown): ReviewResult => resultSchema.parse(stored);
