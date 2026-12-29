"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import {
  column,
  nextButton,
  pageTitle,
  panel,
  primaryButton,
  secondaryButton,
  stepTitle,
  textButton,
} from "@/components/styles";
import type { Session } from "@/learning/lesson";
import { errorText } from "@/learning/refusals";
import { id } from "@/messages/id";
import { BlockContent } from "./blocks";
import type { PlayerControls } from "./controls";
import { FinishStep } from "./finish-step";
import { PlayerFrame } from "./player-frame";
import { SessionResult } from "./session-result";
import { useHeadingFocus } from "./use-heading-focus";

const { learn, player } = id;

export function SessionPlayer({
  session,
  hasNext,
  controls,
}: Readonly<{ session: Session; hasNext: boolean; controls: PlayerControls }>) {
  const [error, setError] = useState<string | null>(null);
  const [isOpening, startOpening] = useTransition();
  const [headingRef, setMoving] = useHeadingFocus();
  const { blocks } = session;
  const { saved } = controls;

  const open = () => {
    if (isOpening) return;
    setError(null);
    startOpening(async () => {
      setMoving(true);
      try {
        await controls.open();
      } catch (cause) {
        setMoving(false);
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
      <div className={column}>
        <Link href={controls.unitHref} className={textButton}>
          {player.backToUnit}
        </Link>
        <h1 lang="en" className={`${pageTitle} mt-4`}>
          {session.title}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-lg text-muted">
          <span>{learn.sessionNumber(session.number)}</span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" />
            {learn.minutes(session.minutes)}
          </span>
        </p>
        <div className={`${panel} mt-6`}>
          <p className="font-semibold">{player.objective}</p>
          <p className="mt-1 max-w-prose text-lg">{session.objective}</p>
          <button
            type="button"
            disabled={isOpening}
            className={`${nextButton} mt-6 max-sm:w-full`}
            onClick={open}
          >
            {isOpening ? player.opening : learn.start}
          </button>
        </div>
        {openError}
      </div>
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
          reviewHref={controls.reviewHref}
          headingRef={headingRef}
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
    setMoving(true);
    window.scrollTo({ top: 0 });
    controls.goToStep(target);
  };
  const isUnanswered = block?.type === "quiz" && !(block.question.itemKey in saved.answers);

  return (
    <PlayerFrame
      step={player.step(step + 1, total)}
      value={step + 1}
      max={total}
      exitHref={controls.unitHref}
      exitText={player.exit}
      isWide={block?.type === "quiz" && block.passage !== undefined}
      actions={
        <>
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
        </>
      }
    >
      {block ? (
        <>
          <h1 ref={headingRef} key={block.key} tabIndex={-1} className={stepTitle}>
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
          headingRef={headingRef}
          onOpenStep={move}
          onFinish={async (reflection) => {
            setMoving(true);
            try {
              await controls.finish(reflection);
            } catch (cause) {
              setMoving(false);
              throw cause;
            }
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </PlayerFrame>
  );
}
