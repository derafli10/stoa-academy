"use client";

import { field, textButton } from "@/components/styles";
import type { Block } from "@/learning/lesson";
import { deleteDraft, saveDraft, type Progress } from "@/learning/progress";
import { id } from "@/messages/id";
import { Checklist, Translation } from "./blocks";

const { player } = id;

type Props = Readonly<{
  block: Extract<Block, { type: "writing" }>;
  draftKey: string;
  progress: Progress;
  update: (change: (progress: Progress) => Progress) => void;
}>;

const maxLength = 4000;

export function WritingTask({ block, draftKey, progress, update }: Props) {
  const text = progress.drafts[draftKey] ?? "";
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
          onChange={(event) => {
            const { value } = event.target;
            update((current) => saveDraft(current, draftKey, value));
          }}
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
          onClick={() => update((current) => deleteDraft(current, draftKey))}
        >
          {player.deleteDraft}
        </button>
      ) : null}
      <Checklist items={block.checklist} />
    </>
  );
}
