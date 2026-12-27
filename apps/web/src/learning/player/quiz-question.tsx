"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type Ref } from "react";
import { field, primaryButton, secondaryButton } from "@/components/styles";
import type { Question } from "@/learning/lesson";
import type { SavedAnswer } from "@/learning/progress";
import { errorText } from "@/learning/refusals";
import { id } from "@/messages/id";
import type { PlayerControls } from "./controls";

const { player } = id;

type Props = Readonly<{
  question: Question;
  answer: SavedAnswer | undefined;
  onAnswer: PlayerControls["answer"];
  /** Reviews allow one answer per question. */
  canRetry?: boolean;
  /** Extra text under the explanation. */
  note?: string | undefined;
}>;

export function QuizQuestion({ question, answer, onAnswer, canRetry = true, note }: Props) {
  const { itemKey, options } = question;
  const [response, setResponse] = useState(answer?.response ?? "");
  const [isRetrying, setIsRetrying] = useState(false);
  const [willReview, setWillReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isChecking, startChecking] = useTransition();
  const isChecked = answer !== undefined && !isRetrying;
  const form = useRef<HTMLFormElement>(null);
  const wasJustChecked = useRef(false);

  // Checking and retrying replace the focused control, so focus moves to what comes next.
  const focusFeedback = (feedback: HTMLDivElement | null) => {
    if (feedback && wasJustChecked.current) {
      feedback.focus();
      wasJustChecked.current = false;
    }
  };
  useEffect(() => {
    if (isRetrying) form.current?.querySelector("input")?.focus();
  }, [isRetrying]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (response.trim() === "" || isChecking) return;
    setError(null);
    startChecking(async () => {
      wasJustChecked.current = true;
      try {
        const { isMistake } = await onAnswer(question, response);
        setWillReview(isMistake);
        setIsRetrying(false);
      } catch (cause) {
        wasJustChecked.current = false;
        setError(errorText(cause, player.error));
      }
    });
  };

  return (
    <form ref={form} onSubmit={submit} className="mt-4">
      <fieldset disabled={isChecked || isChecking}>
        <legend>
          <span lang="en" className="block">
            {question.instruction}
          </span>
          <span className="block text-muted">{question.instructionTranslation}</span>
          <span lang="en" className="mt-4 block text-xl font-semibold">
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
                  name={itemKey}
                  value={code}
                  checked={response === code}
                  onChange={() => setResponse(code)}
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
              onChange={(event) => setResponse(event.target.value)}
              maxLength={200}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={`${field} mt-1`}
            />
          </label>
        )}
      </fieldset>

      {error ? (
        <p role="alert" className="mt-4 font-semibold text-miss">
          {error}
        </p>
      ) : null}

      {isChecked ? (
        <Feedback
          ref={focusFeedback}
          answer={answer}
          note={willReview ? player.willReview : note}
          onRetry={
            canRetry
              ? () => {
                  setResponse("");
                  setIsRetrying(true);
                }
              : undefined
          }
        />
      ) : (
        <button
          type="submit"
          disabled={response.trim() === "" || isChecking}
          className={`${primaryButton} mt-6`}
        >
          {isChecking ? player.checking : player.check}
        </button>
      )}
    </form>
  );
}

function Feedback({
  answer,
  note,
  onRetry,
  ref,
}: Readonly<{
  answer: SavedAnswer;
  note: string | undefined;
  onRetry: (() => void) | undefined;
  ref: Ref<HTMLDivElement>;
}>) {
  const { isCorrect, correctAnswers, rationale } = answer;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`mt-6 rounded-lg p-5 outline-none ${isCorrect ? "bg-good-soft" : "bg-miss-soft"}`}
    >
      <p className={`text-lg font-bold ${isCorrect ? "text-good" : "text-miss"}`}>
        {isCorrect ? player.correct : player.incorrect}
      </p>
      {isCorrect ? null : (
        <p className="mt-1">
          {player.correctAnswer}{" "}
          <strong lang="en">{correctAnswers.join(" / ")}</strong>
        </p>
      )}
      <p className="mt-2 leading-relaxed">{rationale}</p>
      {note ? <p className="mt-2 text-muted">{note}</p> : null}
      {isCorrect || !onRetry ? null : (
        <button type="button" onClick={onRetry} className={`${secondaryButton} mt-4`}>
          {player.retry}
        </button>
      )}
    </div>
  );
}
