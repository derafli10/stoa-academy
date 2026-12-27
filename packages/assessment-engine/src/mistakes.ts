import type { Domain, ErrorPattern } from "@stoa/shared-types";
import { normaliseText, scoreResponse, type AnswerKey } from "./scoring";

export type MistakeState = Readonly<{
  wrongCount: number;
  lastSeenAt: Date;
}> &
  Readonly<
    | { stage: 1 | 2 | 3; nextReviewAt: Date; masteredAt: null }
    | { stage: 4; nextReviewAt: null; masteredAt: Date }
  >;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAfter = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

/** A confirmed error outside a review. Also reopens a cleared mistake. */
export function recordError(current: MistakeState | null, now: Date): MistakeState {
  return {
    stage: 1,
    wrongCount: (current?.wrongCount ?? 0) + 1,
    nextReviewAt: daysAfter(now, 1),
    masteredAt: null,
    lastSeenAt: now,
  };
}

export function isDue(state: MistakeState, now: Date): boolean {
  return state.nextReviewAt !== null && state.nextReviewAt.getTime() <= now.getTime();
}

/** Applies a completed review. Early practice and cleared mistakes stay unchanged. */
export function applyReview(state: MistakeState, isCorrect: boolean, now: Date): MistakeState {
  if (state.stage === 4 || !isDue(state, now)) return state;
  if (!isCorrect) return recordError(state, now);

  const base = { wrongCount: state.wrongCount, lastSeenAt: now };
  switch (state.stage) {
    case 1:
      return { ...base, stage: 2, nextReviewAt: daysAfter(now, 3), masteredAt: null };
    case 2:
      return { ...base, stage: 3, nextReviewAt: daysAfter(now, 7), masteredAt: null };
    case 3:
      return { ...base, stage: 4, nextReviewAt: null, masteredAt: now };
  }
}

export type DiagnosableItem = Readonly<{
  domain: Domain;
  key: AnswerKey;
  /** Wrong option code, or normalised typed answer, to its error pattern. */
  errorMap: Readonly<Record<string, ErrorPattern>>;
}>;

/** Only mapped Grammar errors reach the Mistake Intelligence Engine in the MVP. */
export function findErrorPattern(
  item: DiagnosableItem,
  response: string | null,
): ErrorPattern | null {
  if (item.domain !== "GRA" || response === null) return null;
  if (scoreResponse(item.key, response).isCorrect !== false) return null;

  const lookup = item.key.type === "choice" ? response : normaliseText(response);
  return Object.hasOwn(item.errorMap, lookup) ? (item.errorMap[lookup] ?? null) : null;
}
