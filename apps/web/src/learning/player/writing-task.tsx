"use client";

import { field, textButton } from "@/components/styles";
import type { Block } from "@/learning/lesson";
import { id } from "@/messages/id";
import { Checklist, Translation } from "./blocks";

const { player } = id;

type Props = Readonly<{
  block: Extract<Block, { type: "writing" }>;
  text: string;
  onChange: (text: string) => void;
}>;

const maxLength = 4000;

export function WritingTask({ block, text, onChange }: Props) {
  const words = text.match(/\S+/g)?.length ?? 0;

  return (
    <>
      <p lang="en" className="mt-4 text-xl leading-relaxed">
        {block.prompt}
      </p>
      <Translation text={block.translation} />
      <label className="mt-4 block">
        <span className="font-semibold">{player.writingLabel}</span>
        <textarea
          lang="en"
          rows={7}
          maxLength={maxLength}
          value={text}
          aria-describedby="writing-help"
          onChange={(event) => onChange(event.target.value)}
          className={`${field} mt-1 leading-relaxed`}
        />
      </label>
      <div id="writing-help" className="mt-1 text-muted">
        <p>{player.words(words, block.minWords, block.maxWords)}</p>
        <p>{player.draftNote}</p>
        <p>{player.noFeedback}</p>
      </div>
      {text ? (
        <button
          type="button"
          className={textButton}
          onClick={() => onChange("")}
        >
          {player.deleteDraft}
        </button>
      ) : null}
      <Checklist items={block.checklist} />
    </>
  );
}
