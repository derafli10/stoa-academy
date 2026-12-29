import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

const looks = {
  not_started: { icon: "open", className: "text-muted" },
  in_progress: { icon: "arrow", className: "font-semibold text-brand" },
  completed: { icon: "check", className: "font-semibold text-good" },
  locked: { icon: "lock", className: "text-muted" },
} as const satisfies Record<string, { icon: IconName; className: string }>;

type Props = Readonly<{ status: keyof typeof looks; children: ReactNode }>;

/** An icon and words, so the state never depends on color alone. */
export function StatusLabel({ status, children }: Props) {
  const { icon, className } = looks[status];
  return (
    <span className={`inline-flex items-start gap-1.5 ${className}`}>
      <Icon name={icon} className="mt-0.75 size-4.5" />
      <span>{children}</span>
    </span>
  );
}
