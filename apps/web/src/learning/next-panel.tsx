import Link from "next/link";
import type { ReactNode } from "react";
import { LinkHint } from "@/components/link-hint";
import { RetryButton } from "@/components/retry-button";
import { nextButton, panel } from "@/components/styles";
import { id } from "@/messages/id";
import { assessmentHref } from "./assessment-list";
import { formatDay } from "./dashboard";
import type { NextAction } from "./next-action";

const { home, learn, login } = id;
const { next: text } = learn;

type Props = Readonly<{
  action: NextAction;
  /** What follows after the reviews. */
  then?: NextAction | undefined;
  unitHref: string;
  timeZone?: string | undefined;
  /** Missing in the sample, which has no account and no review page. */
  reviewHref?: string | undefined;
  /** The stoa of this unit. */
  children: ReactNode;
}>;

function thenText(then: NextAction | undefined): string | null {
  if (then?.kind === "session") return text.then(learn.sessionNumber(then.session.number));
  if (then?.kind === "test") return text.then(text.thenTest(then.form));
  return null;
}

/** The one thing to do now. Every state of a unit has its own words and at most one button. */
export function NextPanel({ children, ...props }: Props) {
  return (
    <section
      aria-labelledby="continue"
      className={`${panel} grid gap-x-12 gap-y-6 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] md:items-center md:p-10`}
    >
      <div>
        <Step {...props} />
      </div>
      <div className="max-md:border-t max-md:border-sage-deep max-md:pt-5">{children}</div>
    </section>
  );
}

function Step({ action, then, unitHref, timeZone, reviewHref }: Omit<Props, "children">) {
  switch (action.kind) {
    case "session": {
      const { session, isFirst, isResumed } = action;
      return (
        <>
          <h2 id="continue" className="text-lg font-semibold">
            {isFirst ? learn.startHeading : learn.continueHeading}
          </h2>
          <p lang="en" className={`${title} mt-2`}>
            {session.title}
          </p>
          <p className={detail}>
            {learn.sessionNumber(session.number)}: {session.focus}. {learn.minutes(session.minutes)}.
          </p>
          <Go href={`${unitHref}/${session.number}`}>{isResumed ? learn.resume : learn.start}</Go>
        </>
      );
    }
    case "review":
      return (
        <Message title={text.review(action.count)} hint={text.reviewHint} extra={thenText(then)}>
          <Go href={reviewHref ?? unitHref}>{learn.reviewNow}</Go>
        </Message>
      );
    case "test": {
      const { form, isResumed } = action;
      return (
        <Message
          title={isResumed ? text.testOpen(form) : text.test(form)}
          hint={isResumed ? text.testOpenHint : text.testHint}
        >
          <Go href={assessmentHref(unitHref, form)}>
            {isResumed ? text.resumeTest(form) : text.openTest(form)}
          </Go>
        </Message>
      );
    }
    case "wait":
      return (
        <Message
          title={text.wait(action.form, formatDay(action.opensAt, timeZone))}
          hint={text.waitHint}
        />
      );
    case "done":
      return reviewHref === undefined ? (
        <Message title={text.doneSample} hint={text.doneSampleHint}>
          <Go href="/masuk">{login.heading}</Go>
        </Message>
      ) : (
        <Message
          title={action.hasTests ? text.done : text.doneNoTests}
          hint={action.hasTests ? text.doneHint : text.doneNoTestsHint}
        />
      );
    case "unknown":
      return (
        <Message title={text.unknown} hint={text.unknownHint}>
          <RetryButton />
        </Message>
      );
  }
}

const title = "font-head text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl";
const detail = "mt-3 max-w-prose text-lg";

function Message({
  title: heading,
  hint,
  extra,
  children,
}: Readonly<{ title: string; hint: string; extra?: string | null; children?: ReactNode }>) {
  return (
    <>
      <h2 id="continue" className={title}>
        {heading}
      </h2>
      <p className={detail}>
        {hint} {extra}
      </p>
      {children}
    </>
  );
}

function Go({ href, children }: Readonly<{ href: string; children: string }>) {
  return (
    <Link href={href} className={`${nextButton} mt-6 max-sm:w-full`}>
      {children}
      <LinkHint />
    </Link>
  );
}

/** Shown when a learner has no unit yet. */
export function EmptyPanel() {
  return (
    <section className={panel}>
      <p className="max-w-prose text-lg">{learn.empty}</p>
      <Go href="/contoh">{home.tryDemo}</Go>
    </section>
  );
}
