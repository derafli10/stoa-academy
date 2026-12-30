"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { textButton } from "@/components/styles";
import type { Block } from "@/learning/lesson";
import { id } from "@/messages/id";
import type { PlayerControls } from "./controls";
import { Listening } from "./listening";
import { ReadAndAnswer } from "./passage";
import { QuizQuestion } from "./quiz-question";
import { WritingTask } from "./writing-task";

const { player } = id;

type Props = Readonly<{ block: Block; controls: PlayerControls }>;

export function BlockContent({ block, controls }: Props) {
  switch (block.type) {
    case "text":
      return (
        <>
          <div lang="en" className="reading mt-5 space-y-5">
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
              className="grid items-baseline gap-x-4 border-b border-line py-4 sm:grid-cols-2"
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
          <p className="mt-4 max-w-prose text-lg leading-relaxed">{block.text}</p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-miss-soft p-4">
              <dt className="flex items-center gap-1.5 font-semibold text-miss">
                <Icon name="close" className="size-4.5" />
                {player.wrongExample}
              </dt>
              <dd lang="en" className="mt-1 text-lg">
                {block.wrong}
              </dd>
            </div>
            <div className="rounded-lg bg-good-soft p-4">
              <dt className="flex items-center gap-1.5 font-semibold text-good">
                <Icon name="check" className="size-4.5" />
                {player.rightExample}
              </dt>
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
          <p lang="en" className="reading mt-5">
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
          text={controls.draft(block.key)}
          onChange={(text) => controls.saveDraft(block.key, text)}
          savedFeedback={controls.savedFeedback(block.key)}
          feedback={controls.feedback(block.key)}
        />
      );
    case "quiz":
      return (
        <ReadAndAnswer passage={block.passage}>
          <QuizQuestion
            question={block.question}
            answer={controls.saved?.answers[block.question.itemKey]}
            onAnswer={controls.answer}
          />
        </ReadAndAnswer>
      );
  }
}

export function Translation({ text }: Readonly<{ text: string }>) {
  return (
    <Disclosure label={player.translation}>
      <p className="max-w-prose text-lg text-muted">{text}</p>
    </Disclosure>
  );
}

export function Disclosure({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <details className="group mt-4">
      <summary className={`${textButton} gap-1`}>
        {label}
        <Icon name="chevron" className="size-5 group-open:rotate-180" />
      </summary>
      {children}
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
