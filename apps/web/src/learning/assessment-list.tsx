import Link from "next/link";
import type { Assessment } from "@/learning/assessment";
import { formatDay } from "@/learning/dashboard";
import { id } from "@/messages/id";

const { assessment: text } = id;

type Props = Readonly<{
  assessments: readonly Assessment[];
  unitHref: string;
  timeZone: string;
}>;

export const assessmentHref = (unitHref: string, form: string) =>
  `${unitHref}/tes/${form.toLowerCase()}`;

/** Says when a locked form opens. */
export function lockedText({ form, opensAt }: Assessment, timeZone: string): string {
  return opensAt === null
    ? text.locked(String.fromCharCode(form.charCodeAt(0) - 1))
    : text.opensOn(formatDay(opensAt, timeZone));
}

export function AssessmentList({ assessments, unitHref, timeZone }: Props) {
  if (assessments.length === 0) return <p className="mt-2 text-muted">{text.none}</p>;
  return (
    <ul className="mt-3 border-t border-line">
      {assessments.map((assessment) => {
        const { form, status, rawScore, maxScore } = assessment;
        return (
          <li key={form} className="border-b border-line">
            {status === "locked" ? (
              <div className="flex flex-wrap justify-between gap-x-6 py-4">
                <span className="text-lg font-semibold">{text.form(form)}</span>
                <span className="text-muted">{lockedText(assessment, timeZone)}</span>
              </div>
            ) : (
              <Link
                href={assessmentHref(unitHref, form)}
                className="flex flex-wrap justify-between gap-x-6 py-4 hover:bg-brand/5 focus-visible:outline-3 focus-visible:outline-brand"
              >
                <span className="text-lg font-semibold">{text.form(form)}</span>
                <span
                  className={status === "not_started" ? "text-muted" : "font-semibold text-brand"}
                >
                  {text.status[status]}
                  {status === "completed" && rawScore !== null && maxScore !== null
                    ? `, ${text.domainScore(rawScore, maxScore)}`
                    : null}
                </span>
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
