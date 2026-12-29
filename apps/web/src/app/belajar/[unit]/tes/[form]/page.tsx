import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/auth/server";
import { StatusLabel } from "@/components/status-label";
import { column, pageTitle, textButton } from "@/components/styles";
import { lockedText } from "@/learning/assessment-list";
import { AssessmentPlayer } from "@/learning/player/assessment-player";
import { getAssessments, getAttemptResult, getDashboard, resumeAttempt } from "@/learning/server";
import { id } from "@/messages/id";

type Props = Readonly<{ params: Promise<{ unit: string; form: string }> }>;

const { assessment: text, learn, meta } = id;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { form } = await params;
  return { title: `${text.form(form.toUpperCase())} | ${meta.title}` };
}

export default async function AssessmentPage({ params }: Props) {
  const { timezone } = await requireAccount("ready");
  const { unit: unitCode, form } = await params;
  if (!/^[a-z]$/.test(form)) notFound();
  const [{ units }, assessments] = await Promise.all([getDashboard(), getAssessments(unitCode)]);
  const unit = units.find((entry) => entry.unitCode === unitCode);
  const position = assessments.findIndex((entry) => entry.form.toLowerCase() === form);
  const assessment = assessments[position];
  if (!unit || !assessment) notFound();

  const unitHref = `/belajar/${unitCode}`;
  const { status, attemptId, formId } = assessment;
  if (status === "locked" || (!unit.isOpen && attemptId === null)) {
    return (
      <div className={column}>
        <h1 className={pageTitle}>{text.form(assessment.form)}</h1>
        <p className="mt-4 text-lg">
          <StatusLabel status="locked">
            {status === "locked" ? lockedText(assessment, timezone) : learn.unitLocked}
          </StatusLabel>
        </p>
        <Link href={unitHref} className={`${textButton} mt-6`}>
          {text.backToUnit}
        </Link>
      </div>
    );
  }

  const next = assessments[position + 1];
  const [attempt, result] = await Promise.all([
    status === "in_progress" ? resumeAttempt(formId) : null,
    status === "completed" && attemptId !== null ? getAttemptResult(attemptId) : null,
  ]);
  return (
    <AssessmentPlayer
      key={formId}
      assessment={assessment}
      attempt={attempt}
      result={result}
      hasOpenSessions={unit.sessions.some((session) => session.status !== "completed")}
      nextForm={
        next?.status === "locked" ? `${text.form(next.form)}: ${lockedText(next, timezone)}` : null
      }
      unitHref={unitHref}
    />
  );
}
