import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAccount } from "@/auth/server";
import { StatusLabel } from "@/components/status-label";
import { AssessmentList } from "@/learning/assessment-list";
import { nextAction } from "@/learning/next-action";
import { getAssessments, getDashboard, orUnknown } from "@/learning/server";
import { SessionList } from "@/learning/session-list";
import { UnitView } from "@/learning/unit-view";
import { id } from "@/messages/id";

const { learn, meta } = id;
export const metadata: Metadata = { title: `${learn.sessionsHeading} | ${meta.title}` };

export default async function UnitPage({ params }: Readonly<{ params: Promise<{ unit: string }> }>) {
  const { timezone } = await requireAccount("ready");
  const { unit: unitCode } = await params;
  const [{ units }, assessments] = await Promise.all([
    getDashboard(),
    orUnknown(getAssessments(unitCode)),
  ]);
  const unit = units.find((entry) => entry.unitCode === unitCode);
  if (!unit) notFound();
  const { title, summary, sessions, isOpen } = unit;
  const unitHref = `/belajar/${unitCode}`;
  const locked = <StatusLabel status="locked">{learn.unitLocked}</StatusLabel>;
  // Reviews have their own page, so here only the sessions and the tests count.
  const action = nextAction({ sessions, assessments, dueReviews: 0 });
  return (
    <UnitView
      title={title}
      summary={summary}
      sessions={isOpen ? sessions : null}
      assessments={assessments}
      assessmentList={
        isOpen ? (
          <AssessmentList
            assessments={assessments}
            unitHref={unitHref}
            timeZone={timezone}
            current={action.kind === "test" ? action.form : undefined}
          />
        ) : (
          <p className="mt-2">{locked}</p>
        )
      }
    >
      {isOpen ? (
        <SessionList
          sessions={sessions}
          unitHref={unitHref}
          current={action.kind === "session" ? action.session.number : undefined}
        />
      ) : (
        <p className="text-lg">{locked}</p>
      )}
    </UnitView>
  );
}
