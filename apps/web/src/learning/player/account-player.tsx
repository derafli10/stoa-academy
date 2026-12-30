"use client";

import { useState } from "react";
import {
  finishSession,
  savePosition,
  startSession,
  submitAnswer,
} from "@/learning/account-actions";
import { agreeToFeedback, requestFeedback } from "@/feedback/actions";
import { readSavedFeedback, withDraft, withFeedback } from "@/feedback/saved-feedback";
import type { FeedbackOffer } from "@/feedback/server";
import { answerTexts, finishPosition, type Lesson } from "@/learning/lesson-data";
import { draftKey } from "@/learning/drafts";
import { useDrafts } from "@/learning/local-store";
import type { SavedSession } from "@/learning/progress";
import { valueOf } from "@/learning/refusals";
import type { PlayerControls } from "./controls";
import { SessionPlayer } from "./session-player";
import { useRequestId } from "./use-request-id";

type Props = Readonly<{ lesson: Lesson; unitCode: string; learnerId: string; offer: FeedbackOffer | null }>;

/** Plays a session for a signed-in learner. The database scores and saves everything. */
export function AccountPlayer({ lesson: opened, unitCode, learnerId, offer: opening }: Props) {
  const [lesson, setLesson] = useState(opened);
  const [offer, setOffer] = useState(opening);
  const [drafts, updateDrafts] = useDrafts();
  const request = useRequestId();
  const { session, sessionId, hasNext, itemVersions, writingVersions, run } = lesson;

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
  const ownKey = (blockKey: string) => draftKey(learnerId, sessionId, blockKey);

  const controls: PlayerControls = {
    unitHref: `/belajar/${unitCode}`,
    reviewHref: "/belajar/ulang",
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
          requestId: request.idFor(`${itemKey}\n${response}`),
          runId: openRunId(),
          itemVersionId,
          response,
        }),
      );
      request.clear();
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
          requestId: request.idFor(`finish\n${reflection}`),
          runId: openRunId(),
          reflection,
        }),
      );
      request.clear();
      change(() => ({ status: "completed", reflection }));
    },
    draft: (blockKey) => drafts?.[ownKey(blockKey)] ?? "",
    saveDraft: (blockKey, text) =>
      updateDrafts((current) => withDraft(current, ownKey(blockKey), text)),
    savedFeedback: (blockKey) => readSavedFeedback(drafts ?? {}, ownKey(blockKey)),
    feedback(blockKey) {
      const itemVersionId = writingVersions[blockKey];
      if (!offer || itemVersionId === undefined) return null;
      const update = (next: Partial<FeedbackOffer>) =>
        setOffer((current) => current && { ...current, ...next });
      return {
        ...offer,
        isSample: false,
        async agree() {
          await agreeToFeedback();
          update({ consented: true });
        },
        async request(text) {
          const reply = await requestFeedback({ runId: openRunId(), itemVersionId, text });
          if (reply.remaining !== undefined) update({ remaining: reply.remaining });
          if (reply.ok) {
            updateDrafts((all) => withFeedback(all, ownKey(blockKey), text, reply.feedback));
          } else if (reply.reason === "feedbackConsent") {
            update({ consented: false });
          } else if (reply.reason === "feedbackLimit") {
            update({ remaining: 0 });
          }
          return reply;
        },
      };
    },
  };
  return <SessionPlayer session={session} hasNext={hasNext} controls={controls} />;
}
