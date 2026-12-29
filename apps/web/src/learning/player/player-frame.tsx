import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LinkHint } from "@/components/link-hint";
import { textButton } from "@/components/styles";

type Props = Readonly<{
  /** Such as "Langkah 2 dari 6". */
  step: string;
  value: number;
  max: number;
  exitHref: string;
  exitText: string;
  /** Wide enough to show a text next to its questions. */
  isWide?: boolean;
  /** Sits above the buttons, for example whether the answers are saved. */
  status?: ReactNode;
  actions: ReactNode;
  children: ReactNode;
}>;

/** The quiet screen for a session, a test or a review: only the way out, the place and the task. */
export function PlayerFrame(props: Props) {
  const { step, value, max, exitHref, exitText, isWide = false, status, actions, children } = props;
  const width = `mx-auto w-full ${isWide ? "max-w-6xl" : "max-w-2xl"}`;
  return (
    <div data-focus-mode className="flex grow flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-6 pt-2 pb-3 sm:py-5">
        <Link href={exitHref} className={`${textButton} gap-1.5 no-underline hover:underline`}>
          <Icon name="close" />
          {exitText}
          <LinkHint />
        </Link>
        <p id="step" className="text-muted sm:order-3">
          {step}
        </p>
        <progress
          aria-labelledby="step"
          value={value}
          max={max}
          className="progress-bar block w-full sm:w-auto sm:flex-1"
        />
      </div>

      <div className={`${width} pt-3 pb-8 max-sm:grow sm:min-h-104 sm:pt-6`}>{children}</div>

      <div className="border-t border-line bg-paper max-sm:sticky max-sm:bottom-0 max-sm:-mx-5 max-sm:px-5 max-sm:pb-[env(safe-area-inset-bottom)] [@media(max-height:500px)]:static">
        <div className={`${width} py-3 sm:pt-6 sm:pb-12`}>
          {status}
          <div className="flex flex-wrap items-center justify-between gap-3">{actions}</div>
        </div>
      </div>
    </div>
  );
}
