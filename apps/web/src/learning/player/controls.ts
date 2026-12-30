import type { FeedbackReply } from "@/feedback/give-feedback";
import type { SavedFeedback } from "@/feedback/saved-feedback";
import type { Question } from "@/learning/lesson";
import type { SavedSession } from "@/learning/progress";

/** Automatic feedback on one text. */
export type FeedbackControls = Readonly<{
  isSample: boolean;
  consented: boolean;
  /** Null in the sample, which has no count. */
  remaining: number | null;
  agree: () => Promise<void>;
  /** Saves the feedback next to the text. */
  request: (text: string) => Promise<FeedbackReply>;
}>;

/** What the player needs. The sample saves in the browser; signed-in learners use the database. */
export type PlayerControls = Readonly<{
  /** Null when the session was never started. */
  saved: SavedSession | null;
  unitHref: string;
  /** Missing in the sample, which has no review page. */
  reviewHref?: string;
  /** Resumes the open session or starts again. */
  open: () => Promise<void>;
  goToStep: (step: number) => void;
  /** Saves the answer. The result tells whether the mistake will be reviewed. */
  answer: (question: Question, response: string) => Promise<{ isMistake: boolean }>;
  finish: (reflection: string) => Promise<void>;
  draft: (blockKey: string) => string;
  saveDraft: (blockKey: string, text: string) => void;
  savedFeedback: (blockKey: string) => SavedFeedback | null;
  /** Null where automatic feedback is not available. */
  feedback: (blockKey: string) => FeedbackControls | null;
}>;
