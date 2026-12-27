"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAssessmentAnswer } from "@/learning/assessment-actions";
import type { Attempt } from "@/learning/assessment";
import { RefusedError, valueOf } from "@/learning/refusals";
import { createSaveQueue, type SaveState } from "@/learning/save-queue";

const typingPause = 800;

/** Keeps the answers on the screen and saves each one shortly after it changes. */
export function useSavedAnswers({ attemptId, sections }: Attempt) {
  const [answers, setAnswers] = useState<ReadonlyMap<number, string>>(
    () =>
      new Map(
        sections.flatMap(({ questions }) =>
          questions.map(({ itemVersionId, response }) => [itemVersionId, response] as const),
        ),
      ),
  );
  const [state, setState] = useState<SaveState | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [queue] = useState(() =>
    createSaveQueue(async (itemVersionId, response) => {
      valueOf(await saveAssessmentAnswer({ attemptId, itemVersionId, response }));
    }, setState),
  );
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Rejects when an answer is still unsaved. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    try {
      await queue.flush();
      setError(null);
    } catch (cause) {
      setError(cause);
      throw cause;
    }
  }, [queue]);
  /** The screen shows a failure through `state`, so nothing is lost here. */
  const saveNow = useCallback(() => {
    flush().catch(() => undefined);
  }, [flush]);

  const answer = (itemVersionId: number, response: string, isTyping: boolean) => {
    setAnswers((current) => new Map(current).set(itemVersionId, response));
    queue.add(itemVersionId, response);
    setState("saving");
    clearTimeout(timer.current);
    if (isTyping) timer.current = setTimeout(saveNow, typingPause);
    else saveNow();
  };

  // Save typed text when the learner leaves the screen before the pause is over.
  useEffect(() => () => {
    clearTimeout(timer.current);
    queue.flush().catch(() => undefined);
  }, [queue]);
  // Trying again cannot help when the database refused, for example after sending the form.
  const canRetry = !(error instanceof RefusedError);
  useEffect(() => {
    if (!canRetry) return;
    if (state !== "saving" && state !== "failed") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state, canRetry]);

  return { answers, answer, flush, saveNow, state, error, canRetry };
}
