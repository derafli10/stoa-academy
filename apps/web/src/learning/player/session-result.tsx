"use client";

import Link from "next/link";
import type { Ref } from "react";
import { LinkHint } from "@/components/link-hint";
import { nextButton, secondaryButton, sectionTitle, textButton } from "@/components/styles";
import { questionKeys, type Session } from "@/learning/lesson";
import { answerTexts } from "@/learning/lesson-data";
import { scoreOf, type SavedSession } from "@/learning/progress";
import { id } from "@/messages/id";
import { AnswerReview } from "./answer-review";
import { ResultLayout } from "./result-layout";

const { learn, player } = id;

type Props = Readonly<{
  session: Session;
  saved: SavedSession;
  hasNext: boolean;
  unitHref: string;
  reviewHref?: string | undefined;
  headingRef: Ref<HTMLHeadingElement>;
  isOpening: boolean;
  onRepeat: () => void;
}>;

export function SessionResult({
  session,
  saved,
  hasNext,
  unitHref,
  reviewHref,
  headingRef,
  isOpening,
  onRepeat,
}: Props) {
  const { correct, total } = scoreOf(saved.answers, questionKeys(session));
  const wrong = session.blocks.flatMap((block) => {
    if (block.type !== "quiz") return [];
    const answer = saved.answers[block.question.itemKey];
    return answer && !answer.isCorrect ? [{ question: block.question, answer }] : [];
  });

  return (
    <ResultLayout
      heading={player.doneHeading}
      headingRef={headingRef}
      summary={
        <>
          <p lang="en" className="mt-1 text-lg text-muted">
            {session.title}
          </p>
          {total > 0 ? (
            <>
              <p className="mt-5 font-head text-2xl font-bold text-brand">
                {player.score(correct, total)}
              </p>
              <p className="mt-1 text-muted">{player.scoreNote}</p>
            </>
          ) : (
            <p className="mt-5 text-lg">{player.noScore}</p>
          )}
        </>
      }
      nextHeading={player.nextHeading}
      next={
        <>
          <p className="mt-2">
            {hasNext ? player.nextSessionHint(session.number + 1) : player.lastSessionHint}
          </p>
          <Link
            href={hasNext ? `${unitHref}/${session.number + 1}` : unitHref}
            className={`${nextButton} mt-4 w-full`}
          >
            {hasNext ? player.nextSession : player.backToUnit}
            <LinkHint />
          </Link>
          {hasNext ? (
            <Link href={unitHref} className={`${textButton} mt-2`}>
              {player.backToUnit}
            </Link>
          ) : null}
        </>
      }
    >
      {wrong.length > 0 ? (
        <section aria-labelledby="look-again">
          <h2 id="look-again" className={sectionTitle}>
            {player.reviewAnswers}
          </h2>
          <ul className="mt-3 border-t border-line">
            {wrong.map(({ question, answer }) => (
              <AnswerReview
                key={question.itemKey}
                question={question}
                response={answerTexts(question, [answer.response])[0] ?? null}
                isCorrect={false}
                correctAnswers={answer.correctAnswers}
                rationale={answer.rationale}
              />
            ))}
          </ul>
          {reviewHref ? (
            <>
              <p className="mt-2">{player.toReview}</p>
              <Link href={reviewHref} className={textButton}>
                {learn.reviewSchedule}
              </Link>
            </>
          ) : null}
        </section>
      ) : null}

      {saved.reflection ? (
        <section aria-labelledby="note">
          <h2 id="note" className={sectionTitle}>
            {player.yourReflection}
          </h2>
          <p className="mt-2 text-lg break-words whitespace-pre-wrap">{saved.reflection}</p>
        </section>
      ) : null}

      <button
        type="button"
        disabled={isOpening}
        className={`${secondaryButton} justify-self-start`}
        onClick={onRepeat}
      >
        {learn.repeat}
      </button>
    </ResultLayout>
  );
}
