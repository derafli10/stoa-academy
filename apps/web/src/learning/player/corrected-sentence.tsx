import { correctSentence } from "@/learning/correction";
import { id } from "@/messages/id";

const { player } = id;

type Props = Readonly<{ stem: string; wrong: string; correctAnswers: readonly string[] }>;

/**
 * Shows the correct answer. A sentence with one gap is corrected in place: the learner's words are
 * struck through and the right ones follow. It only uses the scored answer, nothing is generated.
 */
export function CorrectedSentence({ stem, wrong, correctAnswers }: Props) {
  const sentence = correctSentence(stem, wrong, correctAnswers);
  if (!sentence) {
    return (
      <p>
        {player.correctAnswer} <strong lang="en">{correctAnswers.join(" / ")}</strong>
      </p>
    );
  }
  return (
    <div>
      <p className="font-semibold">{player.correction}</p>
      <p lang="en" className="mt-1 text-lg leading-loose">
        {sentence.before}
        <del className="rounded-sm bg-miss-soft px-1 text-miss decoration-2">
          <span lang="id" className="sr-only">
            {player.correctionWrong}{" "}
          </span>
          {sentence.wrong}
        </del>{" "}
        <ins className="rounded-sm bg-good-soft px-1 font-bold text-good decoration-2 underline-offset-4">
          <span lang="id" className="sr-only">
            {player.correctionRight}{" "}
          </span>
          {sentence.right}
        </ins>
        {sentence.after}
      </p>
    </div>
  );
}
