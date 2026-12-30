"use client";

import { useState } from "react";
import { requestSampleFeedback } from "@/feedback/actions";
import { readSavedFeedback, withDraft, withFeedback } from "@/feedback/saved-feedback";
import { submitSampleAnswer } from "@/learning/actions";
import { questionKeys, type Session } from "@/learning/lesson";
import { useProgress } from "@/learning/local-store";
import {
  answerQuestion,
  completeSession,
  goToStep,
  openSession,
} from "@/learning/progress";
import { id } from "@/messages/id";
import type { PlayerControls } from "./controls";
import { SessionPlayer } from "./session-player";

type Props = Readonly<{ session: Session; hasNext: boolean; unitHref: string; hasFeedback: boolean }>;

/** Plays a sample session. Progress stays in this browser. */
export function SamplePlayer({ session, hasNext, unitHref, hasFeedback }: Props) {
  const [progress, update] = useProgress();
  const [consented, setConsented] = useState(false);
  if (!progress) return <p className="min-h-96 text-muted">{id.learn.loading}</p>;

  const { sessionKey } = session;
  const draftKey = (blockKey: string) => `${sessionKey}/${blockKey}`;
  const controls: PlayerControls = {
    unitHref,
    saved: progress.sessions[sessionKey] ?? null,
    open: () => {
      update((current) => openSession(current, sessionKey));
      return Promise.resolve();
    },
    goToStep: (step) => update((current) => goToStep(current, sessionKey, step)),
    async answer({ itemKey }, response) {
      const result = await submitSampleAnswer(itemKey, response);
      update((current) =>
        answerQuestion(current, sessionKey, itemKey, response, result, new Date()),
      );
      return result;
    },
    finish: (reflection) => {
      update((current) =>
        completeSession(current, sessionKey, questionKeys(session), reflection),
      );
      return Promise.resolve();
    },
    draft: (blockKey) => progress.drafts[draftKey(blockKey)] ?? "",
    saveDraft: (blockKey, text) =>
      update((current) => ({
        ...current,
        drafts: withDraft(current.drafts, draftKey(blockKey), text),
      })),
    savedFeedback: (blockKey) => readSavedFeedback(progress.drafts, draftKey(blockKey)),
    feedback: (blockKey) =>
      hasFeedback
        ? {
            isSample: true,
            consented,
            remaining: null,
            agree: () => {
              setConsented(true);
              return Promise.resolve();
            },
            async request(text) {
              const reply = await requestSampleFeedback({ sessionKey, blockKey, text });
              if (reply.ok) {
                update((current) => ({
                  ...current,
                  drafts: withFeedback(current.drafts, draftKey(blockKey), text, reply.feedback),
                }));
              }
              return reply;
            },
          }
        : null,
  };
  return <SessionPlayer session={session} hasNext={hasNext} controls={controls} />;
}
