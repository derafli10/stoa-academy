import type { Metadata } from "next";
import { sampleUnit } from "@/learning/sample-lessons";
import { id } from "@/messages/id";
import { SessionList } from "./session-list";

export const metadata: Metadata = { title: `${sampleUnit.title} | ${id.meta.title}` };

export default function UnitPage() {
  const { learn } = id;
  return (
    <>
      <h1 lang="en" className="text-3xl font-bold">
        {sampleUnit.title}
      </h1>
      <p className="mt-2 text-lg text-muted">{sampleUnit.summary}</p>
      <SessionList
        sessions={sampleUnit.sessions.map(({ sessionKey, number, title, focus, minutes }) => ({
          sessionKey,
          number,
          title,
          focus,
          minutes,
        }))}
      />
      <section aria-labelledby="assessment" className="mt-10">
        <h2 id="assessment" className="text-xl font-bold">
          {learn.assessmentHeading}
        </h2>
        <p className="mt-2 text-muted">{learn.assessmentClosed}</p>
      </section>
    </>
  );
}
