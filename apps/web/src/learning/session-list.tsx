import Link from "next/link";
import { LinkHint } from "@/components/link-hint";
import { StatusLabel } from "@/components/status-label";
import { row } from "@/components/styles";
import type { SessionSummary } from "@/learning/dashboard";
import { id } from "@/messages/id";

type Props = Readonly<{
  sessions: readonly SessionSummary[];
  unitHref: string;
  /** The session to do next, which stands out. */
  current?: number | undefined;
  /** False while the progress is still being read. An unknown status is not "not started". */
  hasStatus?: boolean;
}>;

export function SessionList({ sessions, unitHref, current, hasStatus = true }: Props) {
  const { learn } = id;
  return (
    <ol className="border-t border-line">
      {sessions.map(({ number, title, focus, minutes, status }) => {
        const isCurrent = number === current;
        return (
          <li key={number} className="border-b border-line">
            <Link
              href={`${unitHref}/${number}`}
              className={`${row} ${isCurrent ? "bg-sage px-4 sm:-mx-4" : ""}`}
            >
              <span
                aria-hidden="true"
                className="w-5 shrink-0 font-head text-lg font-bold text-brand tabular-nums"
              >
                {number}
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <span className="min-w-0 flex-1 basis-56">
                  <span lang="en" className="block text-lg font-semibold">
                    {title}
                  </span>
                  <span className="block text-muted">
                    {focus}. <span className="whitespace-nowrap">{learn.minutes(minutes)}.</span>
                  </span>
                </span>
                {hasStatus ? (
                  <StatusLabel status={status}>{learn.status[status]}</StatusLabel>
                ) : null}
              </span>
              {isCurrent ? (
                <span className="ml-9 inline-flex min-h-11 basis-full items-center font-semibold text-brand underline underline-offset-4">
                  {status === "in_progress" ? learn.resume : learn.start}
                </span>
              ) : null}
              <LinkHint />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
