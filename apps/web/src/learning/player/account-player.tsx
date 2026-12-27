"use client";

import { useRef, useState } from "react";
import {
  finishSession,
  savePosition,
  startSession,
  submitAnswer,
} from "@/learning/account-actions";
import { answerTexts, finishPosition, type Lesson } from "@/learning/lesson-data";
import { useDrafts } from "@/learning/local-store";
import { saveDraft, type SavedSession } from "@/learning/progress";
import { valueOf } from "@/learning/refusals";
import type { PlayerControls } from "./controls";
import { SessionPlayer } from "./session-player";

type Props = Readonly<{ lesson: Lesson; unitCode: string; learnerId: string }>;

/** Plays a session for a signed-in learner. The database scores and saves everything. */
export function AccountPlayer({ lesson: opened, unitCode, learnerId }: Props) {
  const [lesson, setLesson] = useState(opened);
  const [drafts, updateDrafts] = useDrafts();
  const request = useRef<{ input: string; id: string } | null>(null);
  const { session, sessionId, hasNext, itemVersions, run } = lesson;

  /** A retry after a lost connection keeps its ID, so the database counts it once. */
  const requestIdFor = (input: string) => {
    if (request.current?.input !== input) {
      request.current = { input, id: crypto.randomUUID() };
    }
    return request.current.id;
  };
  const change = (next: (saved: SavedSession) => Partial<SavedSession>) =>
    setLesson((current) =>
      current.run
        ? {
            ...current,
            run: {
              ...current.run,
              saved: { ...current.run.saved, ...next(current.run.saved) },
            },
          }
        : current,
    );
  const openRunId = () => {
    if (!run) throw new Error("The session is not open");
    return run.id;
  };
  // Several people may share a device, so drafts belong to one learner.
  const draftKey = (blockKey: string) => `${learnerId}/${sessionId}/${blockKey}`;

  const controls: PlayerControls = {
    unitHref: `/belajar/${unitCode}`,
    saved: run?.saved ?? null,
    async open() {
      setLesson(valueOf(await startSession({ sessionId, unitCode, number: session.number })));
    },
    goToStep(step) {
      change(() => ({ step }));
      // Losing a position is harmless: the learner resumes one step earlier.
      savePosition(openRunId(), session.blocks[step]?.key ?? finishPosition).catch(() => undefined);
    },
    async answer(question, response) {
      const { itemKey } = question;
      const itemVersionId = itemVersions[itemKey];
      if (itemVersionId === undefined) throw new Error(`Unknown question ${itemKey}`);
      const { isMistake, correctAnswers, ...result } = valueOf(
        await submitAnswer({
          requestId: requestIdFor(`${itemKey}\n${response}`),
          runId: openRunId(),
          itemVersionId,
          response,
        }),
      );
      request.current = null;
      change(({ answers }) => ({
        answers: {
          ...answers,
          [itemKey]: {
            ...result,
            response,
            correctAnswers: answerTexts(question, correctAnswers),
            tries: (answers[itemKey]?.tries ?? 0) + 1,
          },
        },
      }));
      return { isMistake };
    },
    async finish(text) {
      const reflection = text.trim();
      valueOf(
        await finishSession({
          requestId: requestIdFor(`finish\n${reflection}`),
          runId: openRunId(),
          reflection,
        }),
      );
      request.current = null;
      change(() => ({ status: "completed", reflection }));
    },
    draft: (blockKey) => drafts?.[draftKey(blockKey)] ?? "",
    saveDraft: (blockKey, text) =>
      updateDrafts((current) => saveDraft(current, draftKey(blockKey), text)),
  };
  return <SessionPlayer session={session} hasNext={hasNext} controls={controls} />;
}
