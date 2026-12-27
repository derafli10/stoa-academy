"use client";

import { useState, useTransition, type Ref } from "react";
import { field, primaryButton, textButton } from "@/components/styles";
import { questionKeys, type Session } from "@/learning/lesson";
import { missingAnswers, type SavedSession } from "@/learning/progress";
import { errorText } from "@/learning/refusals";
import { id } from "@/messages/id";

const { player } = id;

type Props = Readonly<{
  session: Session;
  answers: SavedSession["answers"];
  headingRef: Ref<HTMLHeadingElement>;
  onOpenStep: (step: number) => void;
  onFinish: (reflection: string) => Promise<void>;
}>;

export function FinishStep({ session, answers, headingRef, onOpenStep, onFinish }: Props) {
  const [reflection, setReflection] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();
  const missing = missingAnswers(answers, questionKeys(session));

  return (
    <>
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold outline-none">
        {player.finishHeading}
      </h1>
      {missing.length > 0 ? (
        <div className="mt-4">
          <p className="text-lg">{player.missing}</p>
          <ul className="mt-2">
            {session.blocks.map((block, index) =>
              block.type === "quiz" && missing.includes(block.question.itemKey) ? (
                <li key={block.key}>
                  <button type="button" className={textButton} onClick={() => onOpenStep(index)}>
                    {player.goToQuestion(index + 1)}
                  </button>
                </li>
              ) : null,
            )}
          </ul>
        </div>
      ) : (
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (isSaving) return;
            setError(null);
            startSaving(async () => {
              try {
                await onFinish(reflection);
              } catch (cause) {
                setError(errorText(cause, player.finishError));
              }
            });
          }}
        >
          <label className="block">
            <span className="text-lg">{player.reflectionLabel}</span>
            <textarea
              rows={3}
              maxLength={280}
              value={reflection}
              aria-describedby="reflection-length"
              onChange={(event) => setReflection(event.target.value)}
              className={`${field} mt-2`}
            />
          </label>
          <p id="reflection-length" className="text-muted">
            {player.characters(reflection.length)}
          </p>
          {error ? (
            <p role="alert" className="mt-4 font-semibold text-miss">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={isSaving} className={`${primaryButton} mt-6`}>
            {isSaving ? player.finishing : player.finish}
          </button>
        </form>
      )}
    </>
  );
}
