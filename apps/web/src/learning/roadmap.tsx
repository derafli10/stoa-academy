import { id } from "@/messages/id";

export function Roadmap() {
  const { learn } = id;
  return (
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
  );
}
