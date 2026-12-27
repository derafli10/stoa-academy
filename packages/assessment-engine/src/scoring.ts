export type AnswerKey = Readonly<
  | { type: "choice"; correctOption: string; maxPoints: number }
  | { type: "text"; acceptedAnswers: readonly string[]; maxPoints: number }
>;

export type ScoreResult = Readonly<{
  status: "answered" | "omitted";
  /** Null when the item was omitted: an omission is not a wrong answer. */
  isCorrect: boolean | null;
  awardedPoints: number;
  maxPoints: number;
}>;

/** Ignores letter case, spacing and curly apostrophes. Spelling must still match. */
export function normaliseText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function scoreResponse(key: AnswerKey, response: string | null): ScoreResult {
  if (response === null || response.trim() === "") {
    return { status: "omitted", isCorrect: null, awardedPoints: 0, maxPoints: key.maxPoints };
  }

  const isCorrect =
    key.type === "choice"
      ? response === key.correctOption
      : key.acceptedAnswers.some((answer) => normaliseText(answer) === normaliseText(response));

  return {
    status: "answered",
    isCorrect,
    awardedPoints: isCorrect ? key.maxPoints : 0,
    maxPoints: key.maxPoints,
  };
}
