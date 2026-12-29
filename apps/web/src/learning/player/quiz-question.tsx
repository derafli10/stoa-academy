"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type Ref } from "react";
import { Icon } from "@/components/icons";
import { primaryButton, secondaryButton } from "@/components/styles";
import type { Question } from "@/learning/lesson";
import { answerTexts } from "@/learning/lesson-data";
import type { SavedAnswer } from "@/learning/progress";
import { errorText } from "@/learning/refusals";
import { id } from "@/messages/id";
import { AnswerField } from "./answer-field";
import type { PlayerControls } from "./controls";
import { CorrectedSentence } from "./corrected-sentence";

const { player } = id;

type Props = Readonly<{
  question: Question;
  answer: SavedAnswer | undefined;
  onAnswer: PlayerControls["answer"];
  /** Reviews allow one answer per question. */
  canRetry?: boolean;
  /** The mistake that a review repeats. It hints at the answer, so it only shows after checking. */
  pattern?: string | undefined;
  /** Extra text under the explanation. */
  note?: string | undefined;
}>;

export function QuizQuestion({ question, answer, onAnswer, canRetry = true, pattern, note }: Props) {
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
    <form ref={form} onSubmit={submit} className="mt-5">
      <fieldset disabled={isChecked || isChecking}>
        <AnswerField
          question={question}
          response={response}
          onChange={setResponse}
          correctAnswers={isChecked ? answer.correctAnswers : undefined}
        />
      </fieldset>

      {error ? (
        <p role="alert" className="mt-4 font-semibold text-miss">
          {error}
        </p>
      ) : null}

      {isChecked ? (
        <Feedback
          ref={focusFeedback}
          question={question}
          answer={answer}
          pattern={pattern}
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
  question,
  answer,
  pattern,
  note,
  onRetry,
  ref,
}: Readonly<{
  question: Question;
  answer: SavedAnswer;
  pattern: string | undefined;
  note: string | undefined;
  onRetry: (() => void) | undefined;
  ref: Ref<HTMLDivElement>;
}>) {
  const { response, isCorrect, correctAnswers, rationale } = answer;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="mt-6 grid justify-items-start gap-4 rounded-lg border border-line bg-white p-5 outline-none"
    >
      <p
        className={`flex items-center gap-2 font-head text-xl font-bold ${isCorrect ? "text-good" : "text-miss"}`}
      >
        <Icon name={isCorrect ? "check" : "close"} className="size-6" />
        {isCorrect ? player.correct : player.incorrect}
      </p>
      {isCorrect ? null : (
        <CorrectedSentence
          stem={question.stem}
          wrong={answerTexts(question, [response])[0] ?? response}
          correctAnswers={correctAnswers}
        />
      )}
      <div>
        <p className="font-semibold">{player.why}</p>
        <p className="mt-1 max-w-prose leading-relaxed">{rationale}</p>
      </div>
      {pattern ? (
        <div>
          <p className="font-semibold">{player.pattern}</p>
          <p className="mt-1 max-w-prose leading-relaxed">{pattern}</p>
        </div>
      ) : null}
      {note ? (
        <p className="flex gap-2 text-muted">
          <Icon name="clock" className="mt-0.5 size-5" />
          {note}
        </p>
      ) : null}
      {isCorrect || !onRetry ? null : (
        <button type="button" onClick={onRetry} className={secondaryButton}>
          {player.retry}
        </button>
      )}
    </div>
  );
}
