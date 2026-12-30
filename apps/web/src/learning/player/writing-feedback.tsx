"use client";

import { useState } from "react";
import { notice, primaryButton, secondaryButton } from "@/components/styles";
import type { FeedbackReply } from "@/feedback/give-feedback";
import type { SavedFeedback } from "@/feedback/saved-feedback";
import { findTextProblem } from "@/feedback/text-check";
import { id } from "@/messages/id";
import type { FeedbackControls } from "./controls";

const { feedback: words, player } = id;

type Reason = Extract<FeedbackReply, { ok: false }>["reason"];

function reasonText(reason: Reason): string {
  return reason in words.problems
    ? words.problems[reason as keyof typeof words.problems]
    : player.refused[reason as keyof typeof player.refused];
}

type Props = Readonly<{
  text: string;
  saved: SavedFeedback | null;
  controls: FeedbackControls;
  isWaiting: boolean;
  onWaiting: (isWaiting: boolean) => void;
}>;

export function WritingFeedback({ text, saved, controls, isWaiting, onWaiting }: Props) {
  const [isAsking, setAsking] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const { consented, remaining } = controls;
  const isCurrent = saved?.text === text;

  const send = async (agreeFirst: boolean) => {
    setAsking(false);
    onWaiting(true);
    try {
      if (agreeFirst) await controls.agree();
      const reply = await controls.request(text);
      setReason(reply.ok ? null : reply.reason);
    } catch {
      setReason("unavailable");
    }
    onWaiting(false);
  };
  const press = () => {
    const problem = findTextProblem(text);
    setReason(problem);
    if (problem) return;
    if (consented) void send(false);
    else setAsking(true);
  };

  return (
    <section aria-labelledby="feedback-heading" className="mt-6">
      <h2 id="feedback-heading" className="font-semibold">
        {words.heading}
      </h2>
      <p className="mt-1 max-w-prose text-muted">{words.hint}</p>
      {remaining === null ? null : <p className="text-muted">{words.remaining(remaining)}</p>}

      {isAsking ? (
        <div className={`${notice} mt-4`}>
          <h3 className="font-semibold">{words.consent.heading}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {words.consent.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
            <li>{controls.isSample ? words.consent.sample : words.consent.withdraw}</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={primaryButton} onClick={() => void send(true)}>
              {words.consent.agree}
            </button>
            <button type="button" className={secondaryButton} onClick={() => setAsking(false)}>
              {words.consent.decline}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isWaiting || remaining === 0 || (isCurrent && text !== "")}
          className={`${secondaryButton} mt-3`}
          onClick={press}
        >
          {isWaiting ? words.waiting : words.ask}
        </button>
      )}

      <div role="status">
        {isWaiting ? <p className="mt-2 text-muted">{words.waitingHint}</p> : null}
        {reason && !isWaiting ? (
          <p className="mt-3 font-semibold text-miss">{reasonText(reason)}</p>
        ) : null}
        {saved && !isWaiting ? <Result saved={saved} isCurrent={isCurrent} /> : null}
      </div>
    </section>
  );
}

function Result({ saved, isCurrent }: Readonly<{ saved: SavedFeedback; isCurrent: boolean }>) {
  const { strength, improvements, nextStep } = saved.feedback;
  return (
    <div className={`${notice} mt-4 max-w-prose`}>
      <p className="text-muted">{words.label}</p>
      {isCurrent ? null : <p className="mt-1 font-semibold">{words.older}</p>}
      <h3 className="mt-3 font-semibold text-good">{words.strength}</h3>
      <p className="mt-1">{strength}</p>
      <h3 className="mt-4 font-semibold">{words.improvements}</h3>
      <ul className="mt-1 space-y-3">
        {improvements.map(({ quote, hint }) => (
          <li key={`${quote}\n${hint}`}>
            {quote ? (
              <q lang="en" className="font-semibold">
                {quote}
              </q>
            ) : null}
            <p>{hint}</p>
          </li>
        ))}
      </ul>
      <h3 className="mt-4 font-semibold">{words.nextStep}</h3>
      <p className="mt-1">{nextStep}</p>
    </div>
  );
}
