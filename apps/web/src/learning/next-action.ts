import type { Assessment } from "./assessment";
import { nextSession, type SessionSummary } from "./dashboard";

export type NextAction =
  | Readonly<{ kind: "session"; session: SessionSummary; isFirst: boolean; isResumed: boolean }>
  /** The count is null when the queue could not be read but something is due. */
  | Readonly<{ kind: "review"; count: number | null }>
  | Readonly<{ kind: "test"; form: string; isResumed: boolean }>
  | Readonly<{ kind: "wait"; form: string; opensAt: string }>
  | Readonly<{ kind: "done"; hasTests: boolean }>
  /** The sessions are done, but the tests could not be read. */
  | Readonly<{ kind: "unknown" }>;

type Progress = Readonly<{
  sessions: readonly SessionSummary[];
  /** Null when the tests could not be read. */
  assessments: readonly Assessment[] | null;
  /** Null when something is due but the number is unknown. */
  dueReviews: number | null;
}>;

/** The one thing to suggest: finish what is open, then review, then learn, then test. */
export function nextAction({ sessions, assessments, dueReviews }: Progress): NextAction {
  const session = nextSession(sessions);
  if (session?.status === "in_progress") {
    return { kind: "session", session, isFirst: false, isResumed: true };
  }
  const openTest = assessments?.find(({ status }) => status === "in_progress");
  if (openTest) return { kind: "test", form: openTest.form, isResumed: true };
  if (dueReviews !== 0) return { kind: "review", count: dueReviews };
  if (session) {
    const isFirst = sessions.every(({ status }) => status === "not_started");
    return { kind: "session", session, isFirst, isResumed: false };
  }
  if (!assessments) return { kind: "unknown" };
  const newTest = assessments.find(({ status }) => status === "not_started");
  if (newTest) return { kind: "test", form: newTest.form, isResumed: false };
  for (const { form, status, opensAt } of assessments) {
    if (status === "locked" && opensAt !== null) return { kind: "wait", form, opensAt };
  }
  return { kind: "done", hasTests: assessments.length > 0 };
}
