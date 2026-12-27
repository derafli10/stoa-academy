"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import type { Session } from "@/learning/lesson";
import { errorText } from "@/learning/refusals";
import { id } from "@/messages/id";
import { BlockContent } from "./blocks";
import type { PlayerControls } from "./controls";
import { FinishStep } from "./finish-step";
import { SessionResult } from "./session-result";

const { learn, player } = id;

export function SessionPlayer({
  session,
  hasNext,
  controls,
}: Readonly<{ session: Session; hasNext: boolean; controls: PlayerControls }>) {
  const [error, setError] = useState<string | null>(null);
  const [isOpening, startOpening] = useTransition();
  const moved = useRef(false);
  const { blocks } = session;
  const { saved } = controls;

  /** After a move, focus goes to the new heading so keyboard and screen-reader users follow. */
  const focusHeading = (heading: HTMLHeadingElement | null) => {
    if (heading && moved.current) {
      heading.focus();
      moved.current = false;
    }
  };

  const open = () => {
    if (isOpening) return;
    setError(null);
    startOpening(async () => {
      moved.current = true;
      try {
        await controls.open();
      } catch (cause) {
        moved.current = false;
        setError(errorText(cause, player.openError));
      }
    });
  };
  const openError = error ? (
    <p role="alert" className="mt-4 font-semibold text-miss">
      {error}
    </p>
  ) : null;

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
        {openError}
        <button
          type="button"
          disabled={isOpening}
          className={`${primaryButton} mt-8`}
          onClick={open}
        >
          {isOpening ? player.opening : learn.start}
        </button>
      </>
    );
  }

  if (saved.status === "completed") {
    return (
      <>
        <SessionResult
          session={session}
          saved={saved}
          hasNext={hasNext}
          unitHref={controls.unitHref}
          headingRef={focusHeading}
          isOpening={isOpening}
          onRepeat={open}
        />
        {openError}
      </>
    );
  }

  const total = blocks.length + 1;
  const step = Math.min(saved.step, blocks.length);
  const block = blocks[step];
  const move = (target: number) => {
    moved.current = true;
    window.scrollTo({ top: 0 });
    controls.goToStep(target);
  };
  const isUnanswered = block?.type === "quiz" && !(block.question.itemKey in saved.answers);

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <p id="step" className="text-muted">
          {player.step(step + 1, total)}
        </p>
        <Link href={controls.unitHref} className={textButton}>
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
              controls={controls}
            />
          </>
        ) : (
          <FinishStep
            session={session}
            answers={saved.answers}
            headingRef={focusHeading}
            onOpenStep={move}
            onFinish={async (reflection) => {
              moved.current = true;
              try {
                await controls.finish(reflection);
              } catch (cause) {
                moved.current = false;
                throw cause;
              }
              window.scrollTo({ top: 0 });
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
