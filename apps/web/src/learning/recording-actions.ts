"use server";

import { recordingPath } from "./recording";
import { getRecordingLink } from "./server";

/** Null when the recording cannot be opened now. It must not refresh the page that plays it. */
export async function recordingLink(path: string): Promise<string | null> {
  return getRecordingLink(recordingPath.parse(path));
}
