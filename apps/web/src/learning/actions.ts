"use server";

import type { AnswerResult } from "./progress";
import { checkSampleAnswer } from "./sample-lessons";

/** Public on purpose: it scores invented sample questions only and stores nothing. */
export async function submitSampleAnswer(
  itemKey: string,
  response: string,
): Promise<AnswerResult> {
  return Promise.resolve(checkSampleAnswer(itemKey, response));
}
