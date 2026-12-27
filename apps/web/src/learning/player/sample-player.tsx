"use client";

import { submitSampleAnswer } from "@/learning/actions";
import { questionKeys, type Session } from "@/learning/lesson";
import { useProgress } from "@/learning/local-store";
import {
  answerQuestion,
  completeSession,
  goToStep,
  openSession,
  saveDraft,
} from "@/learning/progress";
import { id } from "@/messages/id";
import type { PlayerControls } from "./controls";
import { SessionPlayer } from "./session-player";

type Props = Readonly<{ session: Session; hasNext: boolean; unitHref: string }>;

/** Plays a sample session. Progress stays in this browser. */
export function SamplePlayer({ session, hasNext, unitHref }: Props) {
  const [progress, update] = useProgress();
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
        drafts: saveDraft(current.drafts, draftKey(blockKey), text),
      })),
  };
  return <SessionPlayer session={session} hasNext={hasNext} controls={controls} />;
}
