import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAccount } from "@/auth/server";
import { getAssessments, getDashboard } from "@/learning/server";
import { AssessmentList } from "@/learning/assessment-list";
import { SessionList } from "@/learning/session-list";
import { UnitView } from "@/learning/unit-view";
import { id } from "@/messages/id";

export const metadata: Metadata = { title: `${id.learn.openUnit} | ${id.meta.title}` };

export default async function UnitPage({ params }: Readonly<{ params: Promise<{ unit: string }> }>) {
  const { timezone } = await requireAccount("ready");
  const { unit: unitCode } = await params;
  const [{ units }, assessments] = await Promise.all([getDashboard(), getAssessments(unitCode)]);
  const unit = units.find((entry) => entry.unitCode === unitCode);
  if (!unit) notFound();
  const unitHref = `/belajar/${unitCode}`;
  return (
    <UnitView
      title={unit.title}
      summary={unit.summary}
      assessment={
        unit.isOpen ? (
          <AssessmentList assessments={assessments} unitHref={unitHref} timeZone={timezone} />
        ) : (
          <p className="mt-2 text-muted">{id.learn.unitLocked}</p>
        )
      }
    >
      {unit.isOpen ? (
        <SessionList sessions={unit.sessions} unitHref={unitHref} />
      ) : (
        <p className="mt-6 text-lg">{id.learn.unitLocked}</p>
      )}
    </UnitView>
  );
}
