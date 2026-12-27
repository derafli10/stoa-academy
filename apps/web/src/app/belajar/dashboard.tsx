"use client";

import Link from "next/link";
import { primaryButton, textButton } from "@/components/styles";
import type { Session } from "@/learning/lesson";
import { emptyProgress, nextSessionKey, sessionStatus } from "@/learning/progress";
import { useProgress } from "@/learning/use-progress";
import { id } from "@/messages/id";

export type SessionSummary = Pick<
  Session,
  "sessionKey" | "number" | "title" | "focus" | "minutes"
>;

const dateFormat = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" });

export function Dashboard({ sessions }: Readonly<{ sessions: readonly SessionSummary[] }>) {
  const [progress, update] = useProgress();
  const { learn } = id;
  if (!progress) return <p className="mt-6 min-h-96 text-muted">{learn.loading}</p>;

  const keys = sessions.map(({ sessionKey }) => sessionKey);
  const next = sessions.find(({ sessionKey }) => sessionKey === nextSessionKey(progress, keys));
  const done = keys.filter((key) => sessionStatus(progress, key) === "completed").length;
  const reviews = Object.values(progress.mistakes)
    .map(({ nextReviewAt }) => nextReviewAt)
    .sort();
  const hasProgress = progress !== emptyProgress && Object.keys(progress.sessions).length > 0;

  return (
    <>
      <section aria-labelledby="continue" className="mt-6 rounded-xl bg-brand p-6 text-white sm:p-8">
        <h2 id="continue" className="font-semibold">
          {learn.continueHeading}
        </h2>
        {next ? (
          <>
            <p lang="en" className="mt-2 text-2xl font-bold sm:text-3xl">
              {next.title}
            </p>
            <p className="mt-1">
              {learn.sessionNumber(next.number)}: {next.focus}. {learn.minutes(next.minutes)}.
            </p>
            <Link
              href={`/belajar/contoh/${next.number}`}
              className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-sun px-5 py-2 font-semibold text-ink hover:bg-sun/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {sessionStatus(progress, next.sessionKey) === "in_progress"
                ? learn.resume
                : learn.start}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-2xl font-bold">{learn.allDone}</p>
            <p className="mt-1">{learn.allDoneHint}</p>
          </>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p id="sessions-done" className="font-semibold">
            {learn.sessionsDone(done, sessions.length)}
          </p>
          <progress
            aria-labelledby="sessions-done"
            value={done}
            max={sessions.length}
            className="progress-bar mt-2 block w-56"
          />
        </div>
        <Link href="/belajar/contoh" className={next ? textButton : primaryButton}>
          {learn.openUnit}
        </Link>
      </div>

      <section aria-labelledby="review" className="mt-10">
        <h2 id="review" className="text-xl font-bold">
          {learn.reviewHeading}
        </h2>
        {reviews[0] === undefined ? (
          <p className="mt-2 text-muted">{learn.reviewNone}</p>
        ) : (
          <p className="mt-2">
            {learn.reviewSome(reviews.length, dateFormat.format(new Date(reviews[0])))}{" "}
            <span className="text-muted">{learn.reviewLater}</span>
          </p>
        )}
      </section>

      {hasProgress ? (
        <button
          type="button"
          className={`${textButton} mt-6`}
          onClick={() => {
            if (window.confirm(learn.resetConfirm)) update(() => emptyProgress);
          }}
        >
          {learn.reset}
        </button>
      ) : null}
    </>
  );
}
