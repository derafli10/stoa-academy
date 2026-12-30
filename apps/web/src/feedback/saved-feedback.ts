import { z } from "zod";
import type { Drafts } from "../learning/drafts";
import { saveDraft } from "../learning/progress";
import { feedbackSchema, type Feedback } from "./feedback";

const savedSchema = z.object({ text: z.string(), feedback: feedbackSchema });
export type SavedFeedback = Readonly<z.infer<typeof savedSchema>>;

/** Stored next to the draft, so everything that removes a learner's drafts removes it too. */
const feedbackKey = (draftKey: string) => `${draftKey}/feedback`;

export function readSavedFeedback(drafts: Drafts, draftKey: string): SavedFeedback | null {
  const stored = drafts[feedbackKey(draftKey)];
  if (stored === undefined) return null;
  try {
    return savedSchema.safeParse(JSON.parse(stored)).data ?? null;
  } catch {
    return null;
  }
}

/** Saves the text. An empty text also removes its feedback, which quotes from it. */
export function withDraft(drafts: Drafts, draftKey: string, text: string): Record<string, string> {
  const saved = saveDraft(drafts, draftKey, text);
  return text === "" ? saveDraft(saved, feedbackKey(draftKey), "") : saved;
}

/** Changes nothing when the learner changed or deleted the text while waiting. */
export function withFeedback(
  drafts: Drafts,
  draftKey: string,
  text: string,
  feedback: Feedback,
): Record<string, string> {
  if (drafts[draftKey] !== text) return { ...drafts };
  return saveDraft(drafts, feedbackKey(draftKey), JSON.stringify({ text, feedback }));
}
