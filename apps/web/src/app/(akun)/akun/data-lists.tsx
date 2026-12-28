import { id } from "@/messages/id";

const { deletion: text } = id;
const lists = [
  { heading: text.removedHeading, lines: text.removed },
  { heading: text.keptHeading, lines: text.kept },
];

/** What deleting an account removes and what it does not. */
export function DataLists() {
  return lists.map(({ heading, lines }) => (
    <section key={heading} className="mt-8">
      <h2 className="font-semibold">{heading}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  ));
}
