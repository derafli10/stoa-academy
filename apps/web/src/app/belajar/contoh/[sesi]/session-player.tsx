"use client";

import Link from "next/link";
import { useRef } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import { questionKeys, type Session } from "@/learning/lesson";
import { completeSession, goToStep, openSession } from "@/learning/progress";
import { useProgress } from "@/learning/use-progress";
import { id } from "@/messages/id";
import { BlockContent } from "./blocks";
import { FinishStep } from "./finish-step";
import { SessionResult } from "./session-result";

const { learn, player } = id;

export function SessionPlayer({
  session,
  hasNext,
}: Readonly<{ session: Session; hasNext: boolean }>) {
  const [progress, update] = useProgress();
  const moved = useRef(false);
  const { sessionKey, blocks } = session;

  /** After a move, focus goes to the new heading so keyboard and screen-reader users follow. */
  const focusHeading = (heading: HTMLHeadingElement | null) => {
    if (heading && moved.current) {
      heading.focus();
      moved.current = false;
    }
  };

  if (!progress) return <p className="min-h-96 text-muted">{learn.loading}</p>;
  const saved = progress.sessions[sessionKey];
  const open = () => {
    moved.current = true;
    update((current) => openSession(current, sessionKey));
  };

  if (!saved) {
    return (
      <>
        <p className="font-semibold text-brand">{learn.sessionNumber(session.number)}</p>
        <h1 lang="en" className="mt-1 text-3xl font-bold">
          {session.title}
        </h1>
        <p className="mt-6 font-semibold">{player.objective}</p>
        <p className="mt-1 text-lg">{session.objective}</p>
        <p className="mt-4 text-muted">{learn.minutes(session.minutes)}.</p>
        <button type="button" className={`${primaryButton} mt-8`} onClick={open}>
          {learn.start}
        </button>
      </>
    );
  }

  if (saved.status === "completed") {
    return (
      <SessionResult
        session={session}
        progress={progress}
        hasNext={hasNext}
        headingRef={focusHeading}
        onRepeat={open}
      />
    );
  }

  const total = blocks.length + 1;
  const step = Math.min(saved.step, blocks.length);
  const block = blocks[step];
  const move = (target: number) => {
    moved.current = true;
    window.scrollTo({ top: 0 });
    update((current) => goToStep(current, sessionKey, target));
  };
  const isUnanswered = block?.type === "quiz" && !(block.question.itemKey in saved.answers);

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p id="step" className="text-muted">
          {player.step(step + 1, total)}
        </p>
        <Link href="/belajar/contoh" className={textButton}>
          {player.exit}
        </Link>
      </div>
      <progress
        aria-labelledby="step"
        value={step + 1}
        max={total}
        className="progress-bar mt-1 block w-full"
      />

      <div className="mt-8 min-h-80">
        {block ? (
          <>
            <h1 ref={focusHeading} key={block.key} tabIndex={-1} className="text-2xl font-bold outline-none">
              {block.title}
            </h1>
            <BlockContent
              key={`${block.key}-content`}
              block={block}
              sessionKey={sessionKey}
              progress={progress}
              update={update}
            />
          </>
        ) : (
          <FinishStep
            session={session}
            progress={progress}
            headingRef={focusHeading}
            onOpenStep={move}
            onFinish={(reflection) => {
              moved.current = true;
              window.scrollTo({ top: 0 });
              update((current) =>
                completeSession(current, sessionKey, questionKeys(session), reflection),
              );
            }}
          />
        )}
      </div>

      <div className="mt-10 flex justify-between gap-4 border-t border-line pt-6">
        {step > 0 ? (
          <button type="button" className={secondaryButton} onClick={() => move(step - 1)}>
            {player.back}
          </button>
        ) : (
          <span />
        )}
        {block ? (
          <button
            type="button"
            className={isUnanswered ? secondaryButton : primaryButton}
            onClick={() => move(step + 1)}
          >
            {isUnanswered ? player.skip : player.next}
          </button>
        ) : null}
      </div>
    </>
  );
}
