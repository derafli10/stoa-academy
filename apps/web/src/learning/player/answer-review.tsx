import { correctSentence } from "@/learning/correction";
import type { Question } from "@/learning/lesson";
import { id } from "@/messages/id";
import { CorrectedSentence } from "./corrected-sentence";

const { assessment, player } = id;

type Props = Readonly<{
  question: Question;
  /** The words of the answer, not the code of an option. Null when it was skipped. */
  response: string | null;
  isCorrect: boolean;
  correctAnswers: readonly string[];
  rationale: string;
}>;

/** One question on a result page: the answer, the correction and the reason. */
export function AnswerReview(props: Props) {
  const { question, response, isCorrect, correctAnswers, rationale } = props;
  const isInPlace =
    !isCorrect && correctSentence(question.stem, response ?? "", correctAnswers) !== null;
  const verdict = (
    <span className={`font-semibold ${isCorrect ? "text-good" : "text-miss"}`}>
      {isCorrect ? player.correct : player.incorrect}
    </span>
  );
  return (
    <li className="grid gap-2 border-b border-line py-5 last:border-b-0">
      {isInPlace ? (
        <p>{verdict}</p>
      ) : (
        <>
          <p lang="en" className="text-lg leading-relaxed font-semibold">
            {question.stem.replace("___", "_____")}
          </p>
          <p>
            {assessment.yourAnswer}{" "}
            {response === null ? (
              assessment.noAnswer
            ) : (
              <>
                <strong lang="en">{response}</strong> {verdict}
              </>
            )}
          </p>
        </>
      )}
      {isCorrect ? null : (
        <CorrectedSentence
          stem={question.stem}
          wrong={response ?? ""}
          correctAnswers={correctAnswers}
        />
      )}
      <p className="max-w-prose text-muted">{rationale}</p>
    </li>
  );
}
