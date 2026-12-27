import Link from "next/link";
import type { SessionSummary } from "@/learning/dashboard";
import { id } from "@/messages/id";

type Props = Readonly<{ sessions: readonly SessionSummary[]; unitHref: string }>;

export function SessionList({ sessions, unitHref }: Props) {
  const { learn } = id;
  return (
    <ol className="mt-8 border-t border-line">
      {sessions.map(({ number, title, focus, minutes, status }) => (
        <li key={number} className="border-b border-line">
          <Link
            href={`${unitHref}/${number}`}
            className="flex gap-4 py-4 hover:bg-brand/5 focus-visible:outline-3 focus-visible:outline-brand"
          >
            <span aria-hidden="true" className="w-6 shrink-0 text-xl font-bold text-brand">
              {number}
            </span>
            <span className="grow">
              <span lang="en" className="block text-lg font-semibold">
                {title}
              </span>
              <span className="block text-muted">
                {focus}. {learn.minutes(minutes)}.
              </span>
            </span>
            <span
              className={
                status === "not_started"
                  ? "shrink-0 text-muted"
                  : "shrink-0 font-semibold text-brand"
              }
            >
              {learn.status[status]}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
