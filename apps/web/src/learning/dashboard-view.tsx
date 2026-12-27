import Link from "next/link";
import { primaryButton, textButton } from "@/components/styles";
import { formatDay, nextSession, type Reviews, type SessionSummary } from "@/learning/dashboard";
import { id } from "@/messages/id";

type Props = Readonly<{
  sessions: readonly SessionSummary[];
  unitHref: string;
  reviews: Reviews;
  timeZone?: string;
}>;

export function DashboardView({ sessions, unitHref, reviews, timeZone }: Props) {
  const { learn } = id;
  const next = nextSession(sessions);
  const done = sessions.filter(({ status }) => status === "completed").length;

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
              href={`${unitHref}/${next.number}`}
              className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-sun px-5 py-2 font-semibold text-ink hover:bg-sun/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {next.status === "in_progress" ? learn.resume : learn.start}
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
        <Link href={unitHref} className={next ? textButton : primaryButton}>
          {learn.openUnit}
        </Link>
      </div>

      <section aria-labelledby="review" className="mt-10">
        <h2 id="review" className="text-xl font-bold">
          {learn.reviewHeading}
        </h2>
        {reviews.nextAt === null ? (
          <p className="mt-2 text-muted">{learn.reviewNone}</p>
        ) : (
          <p className="mt-2">
            {learn.reviewSome(reviews.count, formatDay(reviews.nextAt, timeZone))}{" "}
            <span className="text-muted">{learn.reviewLater}</span>
          </p>
        )}
      </section>
    </>
  );
}
