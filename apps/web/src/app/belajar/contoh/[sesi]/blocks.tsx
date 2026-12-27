"use client";

import { textButton } from "@/components/styles";
import type { Block } from "@/learning/lesson";
import type { Progress } from "@/learning/progress";
import { id } from "@/messages/id";
import { Listening } from "./listening";
import { QuizQuestion } from "./quiz-question";
import { WritingTask } from "./writing-task";

const { player } = id;

type Props = Readonly<{
  block: Block;
  sessionKey: string;
  progress: Progress;
  update: (change: (progress: Progress) => Progress) => void;
}>;

export function BlockContent({ block, sessionKey, progress, update }: Props) {
  switch (block.type) {
    case "text":
      return (
        <>
          <div lang="en" className="mt-4 space-y-4 text-xl leading-relaxed">
            {block.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {block.translation ? <Translation text={block.translation} /> : null}
        </>
      );
    case "vocabulary":
      return (
        <dl className="mt-6 border-t border-line">
          {block.words.map(({ term, meaning }) => (
            <div
              key={term}
              className="grid grid-cols-2 items-baseline gap-4 border-b border-line py-4"
            >
              <dt lang="en" className="text-xl font-bold">
                {term}
              </dt>
              <dd className="text-lg text-muted">{meaning}</dd>
            </div>
          ))}
        </dl>
      );
    case "tip":
      return (
        <>
          <p className="mt-4 text-lg leading-relaxed">{block.explanation}</p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-miss-soft p-4">
              <dt className="font-semibold text-miss">{player.wrongExample}</dt>
              <dd lang="en" className="mt-1 text-lg">
                {block.wrong}
              </dd>
            </div>
            <div className="rounded-lg bg-good-soft p-4">
              <dt className="font-semibold text-good">{player.rightExample}</dt>
              <dd lang="en" className="mt-1 text-lg">
                {block.right}
              </dd>
            </div>
          </dl>
        </>
      );
    case "listening":
      return <Listening intro={block.intro} script={block.script} />;
    case "speaking":
      return (
        <>
          <p lang="en" className="mt-4 text-xl leading-relaxed">
            {block.prompt}
          </p>
          <Translation text={block.translation} />
          <p className="mt-4 text-muted">{player.speakingNote}</p>
          <Checklist items={block.checklist} />
        </>
      );
    case "writing":
      return (
        <WritingTask
          block={block}
          draftKey={`${sessionKey}/${block.key}`}
          progress={progress}
          update={update}
        />
      );
    case "quiz":
      return (
        <>
          {block.passage ? (
            <section aria-label={player.passage} className="mt-4 rounded-lg border border-line bg-white p-5">
              <p lang="en" className="text-lg leading-relaxed">
                {block.passage}
              </p>
            </section>
          ) : null}
          <QuizQuestion
            question={block.question}
            sessionKey={sessionKey}
            answer={progress.sessions[sessionKey]?.answers[block.question.itemKey]}
            update={update}
          />
        </>
      );
  }
}

export function Translation({ text }: Readonly<{ text: string }>) {
  return (
    <details className="mt-4">
      <summary className={`${textButton} inline-block`}>{player.translation}</summary>
      <p className="mt-1 text-lg text-muted">{text}</p>
    </details>
  );
}

export function Checklist({ items }: Readonly<{ items: readonly string[] }>) {
  return (
    <fieldset className="mt-6">
      <legend className="font-semibold">{player.checklist}</legend>
      {items.map((item) => (
        <label key={item} className="flex min-h-12 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 shrink-0 accent-brand" />
          {item}
        </label>
      ))}
    </fieldset>
  );
}
