import { field } from "@/components/styles";
import type { Question } from "@/learning/lesson";
import { id } from "@/messages/id";

const { player } = id;

type Props = Readonly<{
  question: Question;
  response: string;
  onChange: (response: string) => void;
  /** Shown before the question in a form with several questions. */
  number?: number;
  /** False when the question above already shows the same instruction. */
  hasInstruction?: boolean;
}>;

/** The question with its options or text box. Place it inside a fieldset. */
export function AnswerField({
  question,
  response,
  onChange,
  number,
  hasInstruction = true,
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
            <span className="mb-4 block text-muted">{question.instructionTranslation}</span>
          </>
        ) : null}
        <span lang="en" className="block text-xl font-semibold">
          {number === undefined ? null : `${number}. `}
          {question.stem.replace("___", "_____")}
        </span>
      </legend>

      {options ? (
        <div className="mt-5 grid gap-3">
          {options.map(({ code, text }) => (
            <label
              key={code}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-muted bg-white px-4 py-3 text-lg has-checked:border-brand has-checked:bg-brand/5 has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-brand has-disabled:cursor-default"
            >
              <input
                type="radio"
                name={question.itemKey}
                value={code}
                checked={response === code}
                onChange={() => onChange(code)}
                className="size-5 shrink-0 accent-brand"
              />
              <span lang="en">{text}</span>
            </label>
          ))}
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
