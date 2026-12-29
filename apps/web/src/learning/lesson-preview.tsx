import "server-only";
import { id } from "@/messages/id";
import { CorrectedSentence } from "./player/corrected-sentence";
import { markBox, MarkIcon, MarkText, optionBox } from "./player/option";
import { checkSampleAnswer, sampleItems } from "./sample-lessons";

const itemKey = "STOA-P1-U099-S01-QST-002";
const chosen = "a";

/** A picture of a real sample question after a wrong answer. It is scored like in the lesson. */
export function LessonPreview() {
  const question = sampleItems[itemKey]?.question;
  const options = question?.options;
  if (!question || !options) throw new Error(`Unknown sample question: ${itemKey}`);
  const { correctAnswers, rationale } = checkSampleAnswer(itemKey, chosen);
  const wrong = options.find(({ code }) => code === chosen)?.text ?? "";
  return (
    <figure className="rounded-2xl border border-line bg-white p-5 sm:p-7">
      <figcaption className="text-muted">{id.home.preview}</figcaption>
      <p lang="en" className="mt-4 text-xl leading-snug font-semibold">
        {question.stem.replace("___", "_____")}
      </p>
      <ul className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {options.map(({ code, text }) => {
          const mark =
            code === chosen ? "wrong" : correctAnswers.includes(text) ? "correct" : null;
          return (
            <li key={code} className={`${optionBox} ${markBox(mark)}`}>
              <MarkIcon mark={mark} />
              <MarkText mark={mark}>{text}</MarkText>
            </li>
          );
        })}
      </ul>
      <div className="mt-5 border-t border-line pt-4">
        <CorrectedSentence stem={question.stem} wrong={wrong} correctAnswers={correctAnswers} />
        <p className="mt-2 text-muted">{rationale}</p>
      </div>
    </figure>
  );
}
