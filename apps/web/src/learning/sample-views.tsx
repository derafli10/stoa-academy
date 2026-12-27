"use client";

import { textButton } from "@/components/styles";
import { id } from "@/messages/id";
import type { SessionSummary } from "./dashboard";
import { DashboardView } from "./dashboard-view";
import { useProgress } from "./local-store";
import { emptyProgress, sessionStatus, type Progress } from "./progress";
import { SessionList } from "./session-list";

/** What the lists need, without the lesson content. */
export type SampleSession = Omit<SessionSummary, "status"> & Readonly<{ sessionKey: string }>;
type Props = Readonly<{ sessions: readonly SampleSession[]; unitHref: string }>;

const withStatus = (sessions: Props["sessions"], progress: Progress): SessionSummary[] =>
  sessions.map(({ sessionKey, ...session }) => ({
    ...session,
    status: sessionStatus(progress, sessionKey),
  }));

export function SampleDashboard({ sessions, unitHref }: Props) {
  const [progress, update] = useProgress();
  const { learn } = id;
  if (!progress) return <p className="mt-6 min-h-96 text-muted">{learn.loading}</p>;

  const reviewDates = Object.values(progress.mistakes)
    .map(({ nextReviewAt }) => nextReviewAt)
    .sort();
  return (
    <>
      <DashboardView
        sessions={withStatus(sessions, progress)}
        unitHref={unitHref}
        reviews={{ count: reviewDates.length, nextAt: reviewDates[0] ?? null }}
      />
      {Object.keys(progress.sessions).length > 0 ? (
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

export function SampleSessionList({ sessions, unitHref }: Props) {
  const [progress] = useProgress();
  return (
    <SessionList sessions={withStatus(sessions, progress ?? emptyProgress)} unitHref={unitHref} />
  );
}
