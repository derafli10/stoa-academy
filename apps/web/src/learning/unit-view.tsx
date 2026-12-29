import type { ReactNode } from "react";
import { pageTitle, sectionTitle } from "@/components/styles";
import { id } from "@/messages/id";
import type { Assessment } from "./assessment";
import type { SessionSummary } from "./dashboard";
import { Stoa } from "./stoa";
import { UnitProgress } from "./unit-progress";

type Props = Readonly<{
  title: string;
  summary: string;
  /** Null while the progress in this browser is still being read, or when the unit is locked. */
  sessions: readonly SessionSummary[] | null;
  assessments?: readonly Assessment[] | null;
  children: ReactNode;
  assessmentList: ReactNode;
}>;

export function UnitView(props: Props) {
  const { title, summary, sessions, assessments, children, assessmentList } = props;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0 flex-1 basis-80">
          <h1 lang="en" className={pageTitle}>
            {title}
          </h1>
          <p className="mt-3 max-w-prose text-lg text-muted">{summary}</p>
          {sessions ? (
            <div className="mt-6">
              <UnitProgress sessions={sessions} />
            </div>
          ) : null}
        </div>
        {sessions ? (
          <Stoa
            sessions={sessions.map(({ status }) => status)}
            tests={(assessments ?? []).map(({ status }) => status)}
            className="w-52 max-sm:hidden"
          />
        ) : null}
      </div>
      <section aria-labelledby="sessions" className="mt-10">
        <h2 id="sessions" className={`${sectionTitle} mb-3`}>
          {id.learn.sessionsHeading}
        </h2>
        {children}
      </section>
      <section aria-labelledby="assessment" className="mt-12">
        <h2 id="assessment" className={sectionTitle}>
          {id.assessment.heading}
        </h2>
        {assessmentList}
      </section>
    </div>
  );
}
