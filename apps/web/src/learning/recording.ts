import { z } from "zod";

/** Where the publishing package places a recording: the stimulus key and its version. */
export const recordingPath = z.string().regex(/^[A-Z0-9-]+\/v\d+\.mp3$/);

export type RecordingState = "loading" | "ready" | "playing" | "failed";
export type RecordingEvent = "loaded" | "played" | "paused" | "ended" | "broken" | "retried";

/** What the player shows next. After a failure only trying again helps. */
export function nextRecordingState(state: RecordingState, event: RecordingEvent): RecordingState {
  if (state === "failed") return event === "retried" ? "loading" : "failed";
  switch (event) {
    case "loaded":
      return state === "loading" ? "ready" : state;
    case "played":
      return "playing";
    case "paused":
    case "ended":
      return "ready";
    case "broken":
      return "failed";
    case "retried":
      return state;
  }
}

/** Pausing before the sound starts also rejects play(). That is not a failure. */
export const isRealPlayError = (cause: unknown) =>
  !(cause instanceof DOMException && cause.name === "AbortError");

export function timeText(seconds: number): string {
  const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
