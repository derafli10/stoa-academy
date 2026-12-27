import type { Metadata } from "next";
import { sampleUnit } from "@/learning/sample-lessons";
import { id } from "@/messages/id";
import { Dashboard } from "./dashboard";

export const metadata: Metadata = { title: `${id.learn.dashboard} | ${id.meta.title}` };

export default function DashboardPage() {
  const { learn } = id;
  // Send only what the list needs, not the lesson content.
  const sessions = sampleUnit.sessions.map(({ sessionKey, number, title, focus, minutes }) => ({
    sessionKey,
    number,
    title,
    focus,
    minutes,
  }));

  return (
    <>
      <h1 className="text-3xl font-bold">{learn.dashboard}</h1>
      <Dashboard sessions={sessions} />

      <section aria-labelledby="roadmap" className="mt-12">
        <h2 id="roadmap" className="text-xl font-bold">
          {learn.roadmapHeading}
        </h2>
        <ol className="mt-4 border-t border-line">
          {learn.phases.map((phase) => (
            <li
              key={phase.name}
              className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-line py-4"
            >
              <div>
                <p className="font-semibold">{phase.name}</p>
                <p className="text-muted">{phase.detail}</p>
              </div>
              <p className={phase.open ? "font-semibold text-brand" : "text-muted"}>
                {phase.open ? learn.phaseOpen : learn.phaseClosed}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
