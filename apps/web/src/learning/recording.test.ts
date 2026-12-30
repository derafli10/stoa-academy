import { describe, expect, it } from "vitest";
import { isRealPlayError, nextRecordingState, recordingPath, timeText } from "./recording";

describe("nextRecordingState", () => {
  it.each([
    ["loading", "loaded", "ready"],
    ["ready", "played", "playing"],
    ["playing", "paused", "ready"],
    ["playing", "ended", "ready"],
    ["loading", "broken", "failed"],
    ["ready", "broken", "failed"],
    ["playing", "broken", "failed"],
    ["failed", "retried", "loading"],
    // Late events of the old link must not hide the failure.
    ["failed", "paused", "failed"],
    ["failed", "loaded", "failed"],
    // A browser can report the length again while the sound plays.
    ["playing", "loaded", "playing"],
  ] as const)("%s + %s = %s", (state, event, next) => {
    expect(nextRecordingState(state, event)).toBe(next);
  });
});

describe("isRealPlayError", () => {
  it("does not treat an interrupted start as a failure", () => {
    expect(isRealPlayError(new DOMException("", "AbortError"))).toBe(false);
    expect(isRealPlayError(new DOMException("", "NotSupportedError"))).toBe(true);
  });
});

describe("timeText", () => {
  it.each([
    [0, "0:00"],
    [31.6, "0:31"],
    [65, "1:05"],
    [NaN, "0:00"],
  ])("shows %s seconds as %s", (seconds, text) => {
    expect(timeText(seconds)).toBe(text);
  });
});

describe("recordingPath", () => {
  it("accepts a stimulus key with a version only", () => {
    expect(recordingPath.safeParse("FAKE-AUDIO/v1.mp3").success).toBe(true);
    for (const path of ["", "../v1.mp3", "FAKE/v1.wav", "FAKE/x/v1.mp3", "fake/v1.mp3", "FAKE/v1.mp3?x=1"]) {
      expect(recordingPath.safeParse(path).success).toBe(false);
    }
  });
});
