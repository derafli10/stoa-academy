import { z } from "zod";
import { hasLink } from "./text-check";

const maxPartLength = 400;
const part = z.string().trim().min(1).max(maxPartLength);

export const feedbackSchema = z.strictObject({
  strength: part,
  improvements: z
    .array(z.strictObject({ quote: z.string().trim().max(maxPartLength), hint: part }))
    .min(1)
    .max(2),
  nextStep: part,
});
export type Feedback = Readonly<z.infer<typeof feedbackSchema>>;

/** Feedback never rates the learner, so an answer that sounds like a rating is not shown. */
const rating =
  /\b(?:band|ielts|cefr|skor|score|nilai|grade|[abc][12])\b|\d\s*%|\d\s*\/\s*\d|\d\s+dari\s+\d/i;

const plain = (text: string) =>
  text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

/** Returns null when the answer breaks a rule. The learner then gets the checklist. */
export function readFeedback(answer: unknown, learnerText: string): Feedback | null {
  const { success, data } = feedbackSchema.safeParse(answer);
  if (!success) return null;
  const comments = [data.strength, data.nextStep, ...data.improvements.map(({ hint }) => hint)];
  if (comments.some((comment) => rating.test(comment) || hasLink(comment))) return null;
  const written = plain(learnerText);
  return data.improvements.every(({ quote }) => written.includes(plain(quote))) ? data : null;
}
