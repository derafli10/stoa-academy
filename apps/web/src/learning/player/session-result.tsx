"use client";

import Link from "next/link";
import type { Ref } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import { questionKeys, type Session } from "@/learning/lesson";
import { scoreOf, type SavedSession } from "@/learning/progress";
import { id } from "@/messages/id";

const { learn, player } = id;

type Props = Readonly<{
  session: Session;
  saved: SavedSession;
  hasNext: boolean;
  unitHref: string;
  headingRef: Ref<HTMLHeadingElement>;
  isOpening: boolean;
  onRepeat: () => void;
}>;

export function SessionResult({
  session,
  saved,
  hasNext,
  unitHref,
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
    <>
      <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
        {player.doneHeading}
      </h1>
      <p lang="en" className="mt-1 text-lg text-muted">
        {session.title}
      </p>

      {total > 0 ? (
        <>
          <p className="mt-6 text-2xl font-bold text-brand">{player.score(correct, total)}</p>
          <p className="mt-1 text-muted">{player.scoreNote}</p>
        </>
      ) : (
        <p className="mt-6 text-lg">{player.noScore}</p>
      )}

      {wrong.length > 0 ? (
        <section aria-labelledby="look-again" className="mt-8">
          <h2 id="look-again" className="text-xl font-bold">
            {player.reviewAnswers}
          </h2>
          <ul className="mt-3 border-t border-line">
            {wrong.map(({ question, answer }) => (
              <li key={question.itemKey} className="border-b border-line py-4 last:border-b-0">
                <p lang="en" className="text-lg">
                  {question.stem.replace("___", "_____")}
                </p>
                <p className="mt-1">
                  {player.correctAnswer}{" "}
                  <strong lang="en">{answer.correctAnswers.join(" / ")}</strong>
                </p>
                <p className="mt-1 text-muted">{answer.rationale}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {saved.reflection ? (
        <section aria-labelledby="note" className="mt-8">
          <h2 id="note" className="text-xl font-bold">
            {player.yourReflection}
          </h2>
          <p className="mt-2 text-lg break-words whitespace-pre-wrap">{saved.reflection}</p>
        </section>
      ) : null}

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        {hasNext ? (
          <Link href={`${unitHref}/${session.number + 1}`} className={primaryButton}>
            {player.nextSession}
          </Link>
        ) : null}
        <button
          type="button"
          disabled={isOpening}
          className={secondaryButton}
          onClick={onRepeat}
        >
          {learn.repeat}
        </button>
        <Link href={unitHref} className={textButton}>
          {player.backToUnit}
        </Link>
      </div>
    </>
  );
}
