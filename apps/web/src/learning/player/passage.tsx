import type { ReactNode } from "react";
import { passageLines } from "@/learning/passage-lines";
import { id } from "@/messages/id";

export function Passage({ text, className = "" }: Readonly<{ text: string; className?: string }>) {
  return (
    <section
      aria-label={id.player.passage}
      className={`rounded-lg border border-line bg-white p-5 sm:p-6 ${className}`}
    >
      <div lang="en" className="reading space-y-3">
        {passageLines(text).map((line, index) => (
          <p key={index}>{line}</p>
        ))}
      </div>
    </section>
  );
}

type Props = Readonly<{ passage: string | undefined; children: ReactNode }>;

/**
 * A text and its questions. On a wide screen the text stays in view on the left. Smaller screens
 * keep the normal order: first read, then answer.
 */
export function ReadAndAnswer({ passage, children }: Props) {
  if (passage === undefined) return children;
  return (
    <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
      <Passage
        text={passage}
        className="mt-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
      />
      <div className="max-lg:mt-8 lg:mt-1">{children}</div>
    </div>
  );
}
