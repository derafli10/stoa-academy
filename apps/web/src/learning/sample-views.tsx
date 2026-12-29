"use client";

import { textButton } from "@/components/styles";
import { id } from "@/messages/id";
import type { SessionSummary } from "./dashboard";
import { DashboardLoading, DashboardView } from "./dashboard-view";
import { useProgress } from "./local-store";
import { nextAction } from "./next-action";
import { emptyProgress, sessionStatus, type Progress } from "./progress";
import { SessionList } from "./session-list";
import { UnitView } from "./unit-view";

/** What the lists need, without the lesson content. */
export type SampleSession = Omit<SessionSummary, "status"> & Readonly<{ sessionKey: string }>;
type Props = Readonly<{
  title: string;
  sessions: readonly SampleSession[];
  unitHref: string;
}>;

const withStatus = (sessions: Props["sessions"], progress: Progress): SessionSummary[] =>
  sessions.map(({ sessionKey, ...session }) => ({
    ...session,
    status: sessionStatus(progress, sessionKey),
  }));

const noTests = <p className="mt-2 text-muted">{id.learn.assessmentSample}</p>;

export function SampleDashboard({ title, sessions, unitHref }: Props) {
  const [progress, update] = useProgress();
  const { learn } = id;
  if (!progress) return <DashboardLoading />;

  const reviewDates = Object.values(progress.mistakes)
    .map(({ nextReviewAt }) => nextReviewAt)
    .sort();
  return (
    <>
      <DashboardView
        title={title}
        sessions={withStatus(sessions, progress)}
        unitHref={unitHref}
        reviews={{ count: reviewDates.length, nextAt: reviewDates[0] ?? null }}
        assessments={[]}
        dueReviews={0}
        assessmentList={noTests}
      />
      {Object.keys(progress.sessions).length > 0 ? (
        <button
          type="button"
          className={`${textButton} mt-6 self-start`}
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

export function SampleUnit({
  title,
  summary,
  sessions,
  unitHref,
}: Props & Readonly<{ summary: string }>) {
  const [progress] = useProgress();
  const current = withStatus(sessions, progress ?? emptyProgress);
  const action = nextAction({ sessions: current, assessments: [], dueReviews: 0 });
  return (
    <UnitView
      title={title}
      summary={summary}
      sessions={progress ? current : null}
      assessmentList={noTests}
    >
      <SessionList
        sessions={current}
        unitHref={unitHref}
        hasStatus={progress !== null}
        current={progress && action.kind === "session" ? action.session.number : undefined}
      />
    </UnitView>
  );
}
