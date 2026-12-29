import Link from "next/link";
import { LinkHint } from "@/components/link-hint";
import { StatusLabel } from "@/components/status-label";
import { row } from "@/components/styles";
import type { Assessment } from "@/learning/assessment";
import { formatDay } from "@/learning/dashboard";
import { id } from "@/messages/id";

const { assessment: text } = id;

type Props = Readonly<{
  /** Null when the tests could not be loaded, which is not the same as having none. */
  assessments: readonly Assessment[] | null;
  unitHref: string;
  timeZone: string;
  /** The test to do next, which stands out. */
  current?: string | undefined;
}>;

export const assessmentHref = (unitHref: string, form: string) =>
  `${unitHref}/tes/${form.toLowerCase()}`;

/** Says when a locked form opens. */
export function lockedText({ form, opensAt }: Assessment, timeZone: string): string {
  return opensAt === null
    ? text.locked(String.fromCharCode(form.charCodeAt(0) - 1))
    : text.opensOn(formatDay(opensAt, timeZone));
}

export function AssessmentList({ assessments, unitHref, timeZone, current }: Props) {
  if (!assessments) return <p className="mt-2 text-muted">{text.unknown}</p>;
  if (assessments.length === 0) return <p className="mt-2 text-muted">{text.none}</p>;
  return (
    <ul className="mt-3 border-t border-line">
      {assessments.map((assessment) => {
        const { form, status, rawScore, maxScore } = assessment;
        const name = <span className="grow text-lg font-semibold">{text.form(form)}</span>;
        return (
          <li key={form} className="border-b border-line">
            {status === "locked" ? (
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-4">
                {name}
                <StatusLabel status="locked">{lockedText(assessment, timeZone)}</StatusLabel>
              </div>
            ) : (
              <Link
                href={assessmentHref(unitHref, form)}
                className={`${row} ${form === current ? "bg-sage px-4 sm:-mx-4" : ""}`}
              >
                {name}
                <StatusLabel status={status}>
                  {text.status[status]}
                  {status === "completed" && rawScore !== null && maxScore !== null
                    ? `, ${text.domainScore(rawScore, maxScore)}`
                    : null}
                </StatusLabel>
                {form === current ? (
                  <span className="inline-flex min-h-11 basis-full items-center font-semibold text-brand underline underline-offset-4">
                    {status === "in_progress" ? text.resume : text.start}
                  </span>
                ) : null}
                <LinkHint />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
