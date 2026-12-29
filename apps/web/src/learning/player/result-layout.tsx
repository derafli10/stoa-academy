import type { ReactNode, Ref } from "react";
import { pageTitle, panel, sectionTitle } from "@/components/styles";

type Props = Readonly<{
  heading: string;
  headingRef: Ref<HTMLHeadingElement>;
  /** The result itself, directly under the heading. */
  summary: ReactNode;
  nextHeading: string;
  /** What to do now. On a phone it comes before the details, so it needs no long scroll. */
  next: ReactNode;
  children: ReactNode;
}>;

export function ResultLayout(props: Props) {
  const { heading, headingRef, summary, nextHeading, next, children } = props;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className={pageTitle}>
          {heading}
        </h1>
        {summary}
      </div>
      <section
        aria-labelledby="next-step"
        className={`${panel} sm:p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1`}
      >
        <h2 id="next-step" className={sectionTitle}>
          {nextHeading}
        </h2>
        {next}
      </section>
      <div className="grid gap-10">{children}</div>
    </div>
  );
}
