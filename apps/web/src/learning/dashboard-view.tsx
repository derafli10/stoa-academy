import Link from "next/link";
import { primaryButton, secondaryButton, textButton } from "@/components/styles";
import { formatDay, nextSession, type Reviews, type SessionSummary } from "@/learning/dashboard";
import { hasDueReview } from "@/learning/reviews";
import { id } from "@/messages/id";

const cardButton =
  "mt-6 inline-flex min-h-12 items-center rounded-lg bg-sun px-5 py-2 font-semibold text-ink " +
  "hover:bg-sun/90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white";

type Props = Readonly<{
  sessions: readonly SessionSummary[];
  unitHref: string;
  reviews: Reviews;
  timeZone?: string;
  /** Missing in the sample, which has no review page. */
  reviewHref?: string;
  /** Set when the sessions are done and the Unit Assessment is the next step. */
  assessmentHref?: string | undefined;
}>;

export function DashboardView({ sessions, unitHref, reviews, timeZone, reviewHref, assessmentHref }: Props) {
  const { learn } = id;
  const next = nextSession(sessions);
  const isDue = hasDueReview(reviews.nextAt);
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
              className={cardButton}
            >
              {next.status === "in_progress" ? learn.resume : learn.start}
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-2xl font-bold">{learn.allDone}</p>
            <p className="mt-1">{assessmentHref ? learn.assessmentNext : learn.allDoneHint}</p>
            {assessmentHref ? (
              <Link href={assessmentHref} className={cardButton}>
                {learn.assessmentOpen}
              </Link>
            ) : null}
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
          <>
            <p className="mt-2">
              {isDue
                ? learn.reviewDue
                : learn.reviewSome(reviews.count, formatDay(reviews.nextAt, timeZone))}{" "}
              {reviewHref ? null : <span className="text-muted">{learn.reviewLater}</span>}
            </p>
            {reviewHref ? (
              <Link
                href={reviewHref}
                className={isDue ? `${secondaryButton} mt-3` : `${textButton} inline-block`}
              >
                {isDue ? learn.reviewNow : learn.reviewSchedule}
              </Link>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
