"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { secondaryButton, textButton } from "@/components/styles";
import { isRealPlayError, nextRecordingState, timeText } from "@/learning/recording";
import { recordingLink } from "@/learning/recording-actions";
import { id } from "@/messages/id";

const { recording: text } = id;

/**
 * Plays a fixed recording. The controls stay in view while the learner scrolls through the
 * questions next to it.
 */
export function Recording({ assetPath }: Readonly<{ assetPath: string }>) {
  const [state, dispatch] = useReducer(nextRecordingState, "loading");
  const [round, setRound] = useState(0);
  // Kept until it fails. A new link would interrupt the sound and load the file again.
  const [link, setLink] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);

  // Asked before the learner presses play: Safari can block sound that starts after waiting.
  useEffect(() => {
    let isGone = false;
    recordingLink(assetPath)
      .catch(() => null)
      .then((found) => {
        if (isGone) return;
        setLink(found);
        // Some phones load nothing before the first tap, so the link alone is enough to start.
        dispatch(found === null ? "broken" : "loaded");
      });
    return () => {
      isGone = true;
    };
  }, [assetPath, round]);

  useEffect(() => {
    const element = audio.current;
    return () => element?.pause();
  }, [link]);

  // The button for trying again is gone by now, so keyboard users continue from here.
  useEffect(() => {
    if (round > 0 && state === "ready" && document.activeElement === document.body) {
      playButton.current?.focus({ preventScroll: true });
    }
  }, [round, state]);

  const play = () => {
    audio.current?.play().catch((cause: unknown) => {
      if (isRealPlayError(cause)) dispatch("broken");
    });
  };

  if (state === "failed") {
    return (
      <div role="alert" className="mt-5 rounded-lg border border-line bg-white p-4">
        <p className="max-w-prose">{text.failed}</p>
        <button
          type="button"
          className={`${secondaryButton} mt-3`}
          onClick={() => {
            setLink(null);
            dispatch("retried");
            setRound(round + 1);
          }}
        >
          {text.retry}
        </button>
      </div>
    );
  }

  const isPlaying = state === "playing";
  return (
    <div
      role="group"
      aria-label={text.label}
      data-recording
      className="sticky top-0 z-10 mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-paper py-3"
    >
      {link ? (
        <audio
          ref={audio}
          src={link}
          preload="metadata"
          onLoadedMetadata={({ currentTarget }) => {
            setDuration(currentTarget.duration);
            // After trying again, continue where the sound stopped.
            if (position > 0) currentTarget.currentTime = position;
          }}
          onTimeUpdate={({ currentTarget }) => setPosition(currentTarget.currentTime)}
          onPlay={() => dispatch("played")}
          onPause={() => dispatch("paused")}
          onEnded={() => dispatch("ended")}
          onError={() => dispatch("broken")}
        />
      ) : null}
      <button
        ref={playButton}
        type="button"
        disabled={state === "loading"}
        className={secondaryButton}
        onClick={() => (isPlaying ? audio.current?.pause() : play())}
      >
        {state === "loading" ? text.loading : isPlaying ? text.pause : text.play}
      </button>
      {position > 0 ? (
        <button
          type="button"
          className={textButton}
          onClick={() => {
            if (audio.current) audio.current.currentTime = 0;
            // Also when a new link has not loaded yet, or it would continue at the old second.
            setPosition(0);
          }}
        >
          {text.restart}
        </button>
      ) : null}
      {duration === null ? null : (
        <p className="ml-auto text-muted tabular-nums">
          {text.time(timeText(position), timeText(duration))}
        </p>
      )}
    </div>
  );
}
