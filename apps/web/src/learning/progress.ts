import { recordError } from "@stoa/assessment-engine";
import { z } from "zod";

/**
 * Progress for the sample unit, saved in the browser only.
 * Signed-in learners will use the database instead, which decides results and reviews.
 */
const answerSchema = z.object({
  response: z.string(),
  isCorrect: z.boolean(),
  correctAnswers: z.array(z.string()),
  rationale: z.string(),
  tries: z.number().int().positive(),
});
const sessionSchema = z.object({
  status: z.enum(["in_progress", "completed"]),
  step: z.number().int().nonnegative(),
  answers: z.record(z.string(), answerSchema),
  reflection: z.string(),
});
const progressSchema = z.object({
  version: z.literal(1),
  sessions: z.record(z.string(), sessionSchema),
  mistakes: z.record(
    z.string(),
    z.object({ wrongCount: z.number().int().positive(), nextReviewAt: z.iso.datetime() }),
  ),
  drafts: z.record(z.string(), z.string()),
});

export type Progress = z.infer<typeof progressSchema>;
export type SavedAnswer = z.infer<typeof answerSchema>;
export type SavedSession = z.infer<typeof sessionSchema>;

export type AnswerResult = Readonly<{
  isCorrect: boolean;
  correctAnswers: string[];
  rationale: string;
  /** True when the wrong answer has a known Grammar cause and should be reviewed. */
  isMistake: boolean;
}>;

export const emptyProgress: Progress = { version: 1, sessions: {}, mistakes: {}, drafts: {} };

export function parseProgress(stored: string | null): Progress {
  if (stored === null) return emptyProgress;
  try {
    const result = progressSchema.safeParse(JSON.parse(stored));
    return result.success ? result.data : emptyProgress;
  } catch {
    return emptyProgress;
  }
}

const freshSession: SavedSession = {
  status: "in_progress",
  step: 0,
  answers: {},
  reflection: "",
};

function updateSession(
  progress: Progress,
  sessionKey: string,
  change: (session: SavedSession) => Partial<SavedSession>,
): Progress {
  const session = progress.sessions[sessionKey] ?? freshSession;
  return {
    ...progress,
    sessions: { ...progress.sessions, [sessionKey]: { ...session, ...change(session) } },
  };
}

/** Resumes an open session. A completed session starts again from the first step. */
export function openSession(progress: Progress, sessionKey: string): Progress {
  if (progress.sessions[sessionKey]?.status === "in_progress") return progress;
  return updateSession(progress, sessionKey, () => freshSession);
}

export function goToStep(progress: Progress, sessionKey: string, step: number): Progress {
  return updateSession(progress, sessionKey, () => ({ step }));
}

export function answerQuestion(
  progress: Progress,
  sessionKey: string,
  itemKey: string,
  response: string,
  result: AnswerResult,
  now: Date,
): Progress {
  const { isCorrect, correctAnswers, rationale, isMistake } = result;
  const next = updateSession(progress, sessionKey, ({ answers }) => ({
    answers: {
      ...answers,
      [itemKey]: {
        response,
        isCorrect,
        correctAnswers,
        rationale,
        tries: (answers[itemKey]?.tries ?? 0) + 1,
      },
    },
  }));
  if (!isMistake) return next;

  const known = progress.mistakes[itemKey];
  const { wrongCount, nextReviewAt } = recordError(
    known
      ? {
          stage: 1,
          wrongCount: known.wrongCount,
          nextReviewAt: new Date(known.nextReviewAt),
          masteredAt: null,
          lastSeenAt: now,
        }
      : null,
    now,
  );
  if (nextReviewAt === null) return next;
  return {
    ...next,
    mistakes: {
      ...progress.mistakes,
      [itemKey]: { wrongCount, nextReviewAt: nextReviewAt.toISOString() },
    },
  };
}

type Answers = SavedSession["answers"];

export function missingAnswers(answers: Answers, requiredKeys: readonly string[]): string[] {
  return requiredKeys.filter((key) => !(key in answers));
}

const maxReflectionLength = 280;

export function completeSession(
  progress: Progress,
  sessionKey: string,
  requiredKeys: readonly string[],
  reflection: string,
): Progress {
  const answers = progress.sessions[sessionKey]?.answers ?? {};
  if (missingAnswers(answers, requiredKeys).length > 0) {
    throw new Error("required questions are missing");
  }
  return updateSession(progress, sessionKey, () => ({
    status: "completed",
    reflection: reflection.trim().slice(0, maxReflectionLength),
  }));
}

/** Practice result from the latest answers. It is not evidence of mastery. */
export function scoreOf(answers: Answers, keys: readonly string[]) {
  return { correct: keys.filter((key) => answers[key]?.isCorrect).length, total: keys.length };
}

export function sessionStatus(progress: Progress, sessionKey: string) {
  return progress.sessions[sessionKey]?.status ?? "not_started";
}

type Drafts = Readonly<Record<string, string>>;

/** An empty text removes the draft. */
export function saveDraft(drafts: Drafts, draftKey: string, text: string): Record<string, string> {
  const others = Object.entries(drafts).filter(([key]) => key !== draftKey);
  return Object.fromEntries(text === "" ? others : [...others, [draftKey, text]]);
}
