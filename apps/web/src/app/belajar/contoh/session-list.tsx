"use client";

import Link from "next/link";
import { sessionStatus } from "@/learning/progress";
import { useProgress } from "@/learning/use-progress";
import { id } from "@/messages/id";
import type { SessionSummary } from "../dashboard";

export function SessionList({ sessions }: Readonly<{ sessions: readonly SessionSummary[] }>) {
  const [progress] = useProgress();
  const { learn } = id;

  return (
    <ol className="mt-8 border-t border-line">
      {sessions.map(({ sessionKey, number, title, focus, minutes }) => {
        const status = progress ? sessionStatus(progress, sessionKey) : null;
        return (
          <li key={sessionKey} className="border-b border-line">
            <Link
              href={`/belajar/contoh/${number}`}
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
                  status === "not_started" || status === null
                    ? "shrink-0 text-muted"
                    : "shrink-0 font-semibold text-brand"
                }
              >
                {status ? learn.status[status] : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
