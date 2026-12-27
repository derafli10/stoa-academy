"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import { formatDay } from "@/learning/dashboard";
import { answerTexts } from "@/learning/lesson-data";
import type { SavedAnswer } from "@/learning/progress";
import { errorText, valueOf } from "@/learning/refusals";
import { startReview, submitReview } from "@/learning/review-actions";
import type { DueMistake, Review, ReviewQueue } from "@/learning/reviews";
import { id } from "@/messages/id";
import { Passage } from "./blocks";
import { QuizQuestion } from "./quiz-question";
import { useHeadingFocus } from "./use-heading-focus";
import { useRequestId } from "./use-request-id";

const { player, review: text } = id;

type Answered = Readonly<{ answer: SavedAnswer; nextReviewAt: string | null }>;
/** One round through the mistakes that were due when it started. */
type Round = Readonly<{
  mistakes: readonly DueMistake[];
  position: number;
  /** Null while the question is loading or could not be loaded. */
  review: Review | null;
  answered: Answered | null;
  correct: number;
  total: number;
}>;

export function ReviewPlayer({ queue, timeZone }: Readonly<{ queue: ReviewQueue; timeZone: string }>) {
  const [round, setRound] = useState<Round | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, startLoading] = useTransition();
  const request = useRequestId();
  const [headingRef, setMoving] = useHeadingFocus();

  const load = (next: Round) => {
    if (isLoading) return;
    setError(null);
    setMoving(true);
    window.scrollTo({ top: 0 });
    const mistake = next.mistakes[next.position];
    if (!mistake) {
      setRound({ ...next, review: null, answered: null });
      return;
    }
    startLoading(async () => {
      try {
        const review = valueOf(await startReview(mistake.mistakeId));
        setRound({ ...next, review, answered: null });
      } catch (cause) {
        setRound({ ...next, review: null, answered: null });
        setError(errorText(cause, text.loadError));
      }
    });
  };
  const advance = (current: Round) => load({ ...current, position: current.position + 1 });

  if (!round) {
    const { due, upcoming } = queue;
    return (
      <>
        <h1 className="text-3xl font-bold">{text.heading}</h1>
        {due.length > 0 ? (
          <>
            <p className="mt-4 text-lg">{text.ready(due.length)}</p>
            <p className="mt-2 text-muted">{text.how}</p>
            <button
              type="button"
              disabled={isLoading}
              className={`${primaryButton} mt-6`}
              onClick={() =>
                load({ mistakes: due, position: 0, review: null, answered: null, correct: 0, total: 0 })
              }
            >
              {isLoading ? player.opening : text.start}
            </button>
          </>
        ) : (
          <p className="mt-4 text-lg">{upcoming.length > 0 ? text.noneToday : text.none}</p>
        )}
        {upcoming.length > 0 ? (
          <section aria-labelledby="upcoming" className="mt-10">
            <h2 id="upcoming" className="text-xl font-bold">
              {text.upcoming}
            </h2>
            <ul className="mt-3 border-t border-line">
              {upcoming.map(({ mistakeId, label, nextAt }) => (
                <li
                  key={mistakeId}
                  className="flex flex-wrap justify-between gap-x-6 border-b border-line py-3"
                >
                  <span className="font-semibold">{label}</span>
                  <span className="text-muted">{formatDay(nextAt, timeZone)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <Link href="/belajar" className={`${textButton} mt-8 inline-block`}>
          {text.back}
        </Link>
      </>
    );
  }

  const { mistakes, position, review, answered, correct, total } = round;
  const mistake = mistakes[position];
  if (!mistake) {
    return (
      <>
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
          {text.doneHeading}
        </h1>
        {total > 0 ? (
          <p className="mt-6 text-2xl font-bold text-brand">{player.score(correct, total)}</p>
        ) : null}
        <p className="mt-2 text-muted">{text.doneNote}</p>
        <Link href="/belajar" className={`${primaryButton} mt-8`}>
          {text.back}
        </Link>
      </>
    );
  }

  const isLast = position === mistakes.length - 1;
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p id="step" className="text-muted">
          {text.step(position + 1, mistakes.length)}
        </p>
        <Link href="/belajar" className={textButton}>
          {text.exit}
        </Link>
      </div>
      <progress
        aria-labelledby="step"
        value={position + 1}
        max={mistakes.length}
        className="progress-bar mt-1 block w-full"
      />
      <h1
        ref={headingRef}
        key={mistake.mistakeId}
        tabIndex={-1}
        className="mt-8 text-2xl font-bold outline-none"
      >
        {mistake.label}
      </h1>
      {review ? (
        <>
          {review.passage ? <Passage text={review.passage} /> : null}
          <QuizQuestion
            key={review.reviewId}
            question={review.question}
            answer={answered?.answer}
            canRetry={false}
            note={
              answered
                ? answered.nextReviewAt === null
                  ? text.cleared
                  : text.next(formatDay(answered.nextReviewAt, timeZone))
                : undefined
            }
            onAnswer={async (question, response) => {
              const { nextReviewAt, correctAnswers, ...result } = valueOf(
                await submitReview({
                  requestId: request.idFor(`${review.reviewId}\n${response}`),
                  reviewId: review.reviewId,
                  response,
                }),
              );
              request.clear();
              setRound({
                ...round,
                correct: correct + (result.isCorrect ? 1 : 0),
                total: total + 1,
                answered: {
                  nextReviewAt,
                  answer: {
                    ...result,
                    response,
                    correctAnswers: answerTexts(question, correctAnswers),
                    tries: 1,
                  },
                },
              });
              return { isMistake: false };
            }}
          />
        </>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 font-semibold text-miss">
          {error}
        </p>
      ) : null}
      <div className="mt-10 flex flex-wrap justify-between gap-4 border-t border-line pt-6">
        {error ? (
          <button
            type="button"
            disabled={isLoading}
            className={secondaryButton}
            onClick={() => load(round)}
          >
            {player.retry}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={isLoading}
          className={answered ? primaryButton : secondaryButton}
          onClick={() => advance(round)}
        >
          {isLoading ? player.opening : !answered ? player.skip : isLast ? text.finish : player.next}
        </button>
      </div>
    </>
  );
}
