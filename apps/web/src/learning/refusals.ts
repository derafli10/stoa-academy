import { id } from "../messages/id";

/** Reasons that the database gives and that the learner can act on. */
export type Refusal = keyof typeof id.player.refused;

/** Exact messages from the database functions. The tests in tests/database check them. */
const refusals: Readonly<Record<string, Refusal>> = {
  "session is not open": "closed",
  "unit is locked": "locked",
  "attempt is not open": "submitted",
  "form was already completed": "submitted",
  "form is not available yet": "formClosed",
  "review is not open": "reviewed",
  "mistake is already cleared": "reviewed",
  "no review item is available": "noReviewItem",
  "feedback is off": "feedbackOff",
  "consent is required": "feedbackConsent",
  "feedback is already running": "feedbackRunning",
  "daily feedback limit is reached": "feedbackLimit",
  "feedback is busy today": "feedbackBusy",
};

const raisedByFunction = "P0001";

export function refusalOf(error: Readonly<{ code: string; message: string }>): Refusal | null {
  return error.code === raisedByFunction ? (refusals[error.message] ?? null) : null;
}

export class RefusedError extends Error {
  constructor(readonly refusal: Refusal) {
    super(refusal);
  }
}

/** Next.js hides thrown errors from the browser, so actions return a refusal as a value. */
export type Outcome<Value> = Readonly<
  { ok: true; value: Value } | { ok: false; refusal: Refusal }
>;

export async function toOutcome<Value>(work: Promise<Value>): Promise<Outcome<Value>> {
  try {
    return { ok: true, value: await work };
  } catch (error) {
    if (error instanceof RefusedError) return { ok: false, refusal: error.refusal };
    throw error;
  }
}

export function valueOf<Value>(outcome: Outcome<Value>): Value {
  if (!outcome.ok) throw new RefusedError(outcome.refusal);
  return outcome.value;
}

export const errorText = (error: unknown, fallback: string): string =>
  error instanceof RefusedError ? id.player.refused[error.refusal] : fallback;
