"use client";

import { useState, type Ref } from "react";
import { field, primaryButton, textButton } from "@/components/styles";
import { questionKeys, type Session } from "@/learning/lesson";
import { missingAnswers, type Progress } from "@/learning/progress";
import { id } from "@/messages/id";

const { player } = id;

type Props = Readonly<{
  session: Session;
  progress: Progress;
  headingRef: Ref<HTMLHeadingElement>;
  onOpenStep: (step: number) => void;
  onFinish: (reflection: string) => void;
}>;

export function FinishStep({ session, progress, headingRef, onOpenStep, onFinish }: Props) {
  const [reflection, setReflection] = useState("");
  const missing = missingAnswers(progress, session.sessionKey, questionKeys(session));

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
            onFinish(reflection);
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
          <button type="submit" className={`${primaryButton} mt-6`}>
            {player.finish}
          </button>
        </form>
      )}
    </>
  );
}
