import { sectionTitle } from "@/components/styles";
import { id } from "@/messages/id";

const { learn } = id;

type Props = Readonly<{ openText?: string; closedText?: string }>;

export function Roadmap({ openText = learn.phaseOpen, closedText = learn.phaseClosed }: Props) {
  return (
    <section aria-labelledby="roadmap" className="mt-14">
      <h2 id="roadmap" className={sectionTitle}>
        {learn.roadmapHeading}
      </h2>
      <ol className="mt-4 grid gap-x-6 md:grid-cols-4">
        {learn.phases.map(({ name, detail, open }) => (
          <li
            key={name}
            className={`flex flex-wrap items-baseline justify-between gap-x-6 border-t py-3 md:block md:border-t-3 ${open ? "border-brand" : "border-line"}`}
          >
            <div>
              <p className="font-semibold">{name}</p>
              <p className="text-muted">{detail}</p>
            </div>
            <p className={`md:mt-2 ${open ? "font-semibold text-brand" : "text-muted"}`}>
              {open ? openText : closedText}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
