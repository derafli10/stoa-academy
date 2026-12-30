"use client";

import { useState } from "react";
import { field, textButton } from "@/components/styles";
import type { SavedFeedback } from "@/feedback/saved-feedback";
import { maxTextLength } from "@/feedback/text-check";
import type { Block } from "@/learning/lesson";
import { id } from "@/messages/id";
import { Checklist, Translation } from "./blocks";
import type { FeedbackControls } from "./controls";
import { WritingFeedback } from "./writing-feedback";

const { player } = id;

type Props = Readonly<{
  block: Extract<Block, { type: "writing" }>;
  text: string;
  onChange: (text: string) => void;
  savedFeedback: SavedFeedback | null;
  feedback: FeedbackControls | null;
}>;

export function WritingTask({ block, text, onChange, savedFeedback, feedback }: Props) {
  const [isWaiting, setWaiting] = useState(false);
  const words = text.match(/\S+/g)?.length ?? 0;

  return (
    <>
      <p lang="en" className="reading mt-5">
        {block.prompt}
      </p>
      <Translation text={block.translation} />
      <label className="mt-4 block">
        <span className="font-semibold">{player.writingLabel}</span>
        <textarea
          lang="en"
          rows={7}
          maxLength={maxTextLength}
          // The feedback must match the text that was sent.
          readOnly={isWaiting}
          value={text}
          aria-describedby="writing-help"
          onChange={(event) => onChange(event.target.value)}
          className={`${field} mt-1 leading-relaxed`}
        />
      </label>
      <div id="writing-help" className="mt-1 text-muted">
        <p>{player.words(words, block.minWords, block.maxWords)}</p>
        <p>{feedback ? id.feedback.draftNote : player.draftNote}</p>
        {feedback ? null : <p>{player.noFeedback}</p>}
      </div>
      {text ? (
        <button
          type="button"
          disabled={isWaiting}
          className={textButton}
          onClick={() => onChange("")}
        >
          {player.deleteDraft}
        </button>
      ) : null}
      {feedback ? (
        <WritingFeedback
          text={text}
          saved={savedFeedback}
          controls={feedback}
          isWaiting={isWaiting}
          onWaiting={setWaiting}
        />
      ) : null}
      <Checklist items={block.checklist} />
    </>
  );
}
