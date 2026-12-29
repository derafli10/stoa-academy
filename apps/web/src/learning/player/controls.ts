import type { Question } from "@/learning/lesson";
import type { SavedSession } from "@/learning/progress";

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
}>;
