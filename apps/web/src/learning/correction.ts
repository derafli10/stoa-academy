export type CorrectedSentence = Readonly<{
  before: string;
  wrong: string;
  right: string;
  after: string;
}>;

/** Places a wrong answer and its correction in the gap. Null when the question has no single gap. */
export function correctSentence(
  stem: string,
  wrong: string,
  correctAnswers: readonly string[],
): CorrectedSentence | null {
  const [before, after, ...others] = stem.split("___");
  if (before === undefined || after === undefined || others.length > 0) return null;
  if (wrong.trim() === "" || correctAnswers.length === 0) return null;
  return { before, wrong: wrong.trim(), right: correctAnswers.join(" / "), after };
}
