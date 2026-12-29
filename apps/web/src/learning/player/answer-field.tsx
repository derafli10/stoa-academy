import { field } from "@/components/styles";
import type { Question } from "@/learning/lesson";
import { id } from "@/messages/id";
import { markBox, MarkIcon, MarkText, optionBox, type Mark } from "./option";

const { player } = id;

type Props = Readonly<{
  question: Question;
  response: string;
  onChange: (response: string) => void;
  /** Shown before the question in a form with several questions. */
  number?: number;
  /** False when the question above already shows the same instruction. */
  hasInstruction?: boolean;
  /** Only after practice was checked. A test never passes this, so it cannot reveal its key. */
  correctAnswers?: readonly string[] | undefined;
}>;

/** The question with its options or text box. Place it inside a fieldset. */
export function AnswerField({
  question,
  response,
  onChange,
  number,
  hasInstruction = true,
  correctAnswers,
}: Props) {
  const { options } = question;
  return (
    <>
      <legend>
        {hasInstruction ? (
          <>
            <span lang="en" className="block">
              {question.instruction}
            </span>
            <span className="mb-3 block text-muted">{question.instructionTranslation}</span>
          </>
        ) : null}
        <span lang="en" className="block text-xl leading-snug font-semibold sm:text-2xl">
          {number === undefined ? null : `${number}. `}
          {question.stem.replace("___", "_____")}
        </span>
      </legend>

      {options ? (
        <div className="mt-5 grid gap-3">
          {options.map(({ code, text }) => {
            const isChosen = response === code;
            const isRight = correctAnswers?.includes(text) ?? false;
            const mark: Mark | null = isChosen
              ? isRight
                ? "right"
                : "wrong"
              : isRight
                ? "correct"
                : null;
            const isMarked = correctAnswers !== undefined;
            return (
              <label
                key={code}
                className={`${optionBox} has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-brand ${
                  isMarked
                    ? markBox(mark)
                    : "border-edge bg-white has-checked:border-brand has-checked:bg-sage has-enabled:cursor-pointer has-enabled:hover:border-brand"
                }`}
              >
                <input
                  type="radio"
                  name={question.itemKey}
                  value={code}
                  checked={isChosen}
                  onChange={() => onChange(code)}
                  className={isMarked ? "sr-only" : "size-6 shrink-0 accent-brand"}
                />
                {isMarked ? <MarkIcon mark={mark} /> : null}
                <MarkText mark={isMarked ? mark : null}>{text}</MarkText>
              </label>
            );
          })}
        </div>
      ) : (
        <label className="mt-5 block">
          <span className="font-semibold">{player.yourAnswer}</span>
          <input
            type="text"
            lang="en"
            value={response}
            onChange={(event) => onChange(event.target.value)}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={`${field} mt-1`}
          />
        </label>
      )}
    </>
  );
}
