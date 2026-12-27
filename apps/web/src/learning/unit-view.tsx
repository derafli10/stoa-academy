import type { ReactNode } from "react";
import { id } from "@/messages/id";

type Props = Readonly<{ title: string; summary: string; children: ReactNode }>;

export function UnitView({ title, summary, children }: Props) {
  const { learn } = id;
  return (
    <>
      <h1 lang="en" className="text-3xl font-bold">
        {title}
      </h1>
      <p className="mt-2 text-lg text-muted">{summary}</p>
      {children}
      <section aria-labelledby="assessment" className="mt-10">
        <h2 id="assessment" className="text-xl font-bold">
          {learn.assessmentHeading}
        </h2>
        <p className="mt-2 text-muted">{learn.assessmentClosed}</p>
      </section>
    </>
  );
}
