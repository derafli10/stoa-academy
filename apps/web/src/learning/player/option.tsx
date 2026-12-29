import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { id } from "@/messages/id";

const { marks } = id.player;
/** How an answered option looks: the learner's own right or wrong one, or the correct one. */
export type Mark = keyof typeof marks;

export const optionBox =
  "flex min-h-14 items-center gap-x-3 rounded-lg border px-4 py-3 text-lg";
export const markBox = (mark: Mark | null) =>
  mark === null
    ? "border-line bg-white"
    : mark === "wrong"
      ? "border-miss bg-miss-soft"
      : "border-good bg-good-soft";

/** Stands where the radio button was. */
export function MarkIcon({ mark }: Readonly<{ mark: Mark | null }>) {
  if (mark === null) return <span className="size-6 shrink-0 rounded-full border border-line" />;
  return (
    <span
      className={`grid size-6 shrink-0 place-items-center rounded-full text-white ${mark === "wrong" ? "bg-miss" : "bg-good"}`}
    >
      <Icon name={mark === "wrong" ? "close" : "check"} className="size-4" />
    </span>
  );
}

export function MarkText({ mark, children }: Readonly<{ mark: Mark | null; children: ReactNode }>) {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4">
      <span lang="en" className="min-w-0 break-words">
        {children}
      </span>
      {mark ? (
        <span
          className={`text-base font-semibold ${mark === "wrong" ? "text-miss" : "text-good"}`}
        >
          {marks[mark]}
        </span>
      ) : null}
    </span>
  );
}
