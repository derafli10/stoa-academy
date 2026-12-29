import Link from "next/link";
import type { ReactNode } from "react";
import { sectionTitle, textButton } from "@/components/styles";
import type { Assessment } from "@/learning/assessment";
import { formatDay, type Reviews, type SessionSummary } from "@/learning/dashboard";
import { hasDueReview } from "@/learning/reviews";
import { id } from "@/messages/id";
import { nextAction } from "./next-action";
import { NextPanel } from "./next-panel";
import { SessionList } from "./session-list";
import { Stoa } from "./stoa";
import { UnitProgress } from "./unit-progress";

type Props = Readonly<{
  title: string;
  sessions: readonly SessionSummary[];
  unitHref: string;
  reviews: Reviews;
  timeZone?: string;
  /** Missing in the sample, which has no review page. */
  reviewHref?: string;
  /** Null when the tests could not be loaded. Empty when the unit has none. */
  assessments: readonly Assessment[] | null;
  /** Null when something is due but the number is unknown. */
  dueReviews: number | null;
  /** The list of tests, or why there is none. */
  assessmentList: ReactNode;
}>;

export function DashboardView(props: Props) {
  const { title, sessions, unitHref, timeZone, reviewHref, assessments, dueReviews } = props;
  const { assessment, learn } = id;
  const action = nextAction({ sessions, assessments, dueReviews });
  const then =
    action.kind === "review" ? nextAction({ sessions, assessments, dueReviews: 0 }) : undefined;

  return (
    <>
      <NextPanel
        action={action}
        then={then}
        unitHref={unitHref}
        timeZone={timeZone}
        reviewHref={reviewHref}
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 md:block">
          <Stoa
            sessions={sessions.map(({ status }) => status)}
            tests={(assessments ?? []).map(({ status }) => status)}
            className="w-28 md:mb-4 md:w-full md:max-w-60"
          />
          <div className="min-w-0 flex-1 basis-40">
            <UnitProgress sessions={sessions} />
          </div>
        </div>
      </NextPanel>

      <div className="mt-12 grid gap-12 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section aria-labelledby="unit">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6">
            <h2 id="unit" lang="en" className={sectionTitle}>
              {title}
            </h2>
            <Link href={unitHref} className={textButton}>
              {learn.openUnit}
            </Link>
          </div>
          <SessionList sessions={sessions} unitHref={unitHref} />
        </section>
        <div className="grid content-start gap-10 md:pt-2">
          <section aria-labelledby="review">
            <h2 id="review" className={sectionTitle}>
              {learn.reviewHeading}
            </h2>
            <ReviewStatus {...props} />
          </section>
          <section aria-labelledby="assessment">
            <h2 id="assessment" className={sectionTitle}>
              {assessment.heading}
            </h2>
            {props.assessmentList}
          </section>
        </div>
      </div>
    </>
  );
}

function ReviewStatus({ reviews, timeZone, reviewHref }: Props) {
  const { learn } = id;
  if (reviews.nextAt === null) return <p className="mt-2 text-muted">{learn.reviewNone}</p>;
  return (
    <>
      <p className="mt-2">
        {hasDueReview(reviews.nextAt)
          ? learn.reviewDue
          : learn.reviewSome(reviews.count, formatDay(reviews.nextAt, timeZone))}{" "}
        {reviewHref ? null : <span className="text-muted">{learn.reviewLater}</span>}
      </p>
      {reviewHref ? (
        <Link href={reviewHref} className={textButton}>
          {learn.reviewSchedule}
        </Link>
      ) : null}
    </>
  );
}

/** Holds the place of the dashboard. It shows no numbers, because none are known yet. */
export function DashboardLoading() {
  return (
    <div role="status">
      <p className="text-muted">{id.learn.loading}</p>
      <div aria-hidden="true" className="mt-4 h-72 rounded-2xl bg-sage" />
      <div aria-hidden="true" className="mt-12 grid gap-4">
        {[1, 2, 3].map((line) => (
          <div key={line} className="h-14 rounded-lg bg-line/50" />
        ))}
      </div>
    </div>
  );
}
