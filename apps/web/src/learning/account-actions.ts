"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Lesson } from "./lesson-data";
import type { AnswerResult } from "./progress";
import { toOutcome, type Outcome } from "./refusals";
import { callDatabase, getLesson } from "./server";

/** Clears pages that the browser kept, so going back never shows old progress. */
const refreshPages = () => {
  revalidatePath("/belajar", "layout");
};

const lessonAddress = z.object({
  sessionId: z.number().int(),
  unitCode: z.string().max(20),
  number: z.number().int(),
});

/** Returns the lesson again, because a new run uses the newest published version. */
export async function startSession(
  address: z.infer<typeof lessonAddress>,
): Promise<Outcome<Lesson>> {
  return toOutcome(start(lessonAddress.parse(address)));
}

async function start({ sessionId, unitCode, number }: z.infer<typeof lessonAddress>) {
  await callDatabase("start_session", { p_session_id: sessionId });
  const lesson = await getLesson(unitCode, number);
  if (!lesson?.run) throw new Error("The session did not start");
  refreshPages();
  return lesson;
}

export async function savePosition(runId: string, blockKey: string): Promise<void> {
  await callDatabase("save_position", {
    p_session_progress_id: z.uuid().parse(runId),
    p_block_key: z.string().max(100).parse(blockKey),
  });
}

const answerInput = z.object({
  requestId: z.uuid(),
  runId: z.uuid(),
  itemVersionId: z.number().int(),
  response: z.string().max(200),
});
const answerResult = z.object({
  isCorrect: z.boolean(),
  correctAnswers: z.array(z.string()),
  rationale: z.string(),
  isMistake: z.boolean(),
});

/** Repeating a request ID returns the first result, so a retry never counts twice. */
export async function submitAnswer(
  input: z.infer<typeof answerInput>,
): Promise<Outcome<AnswerResult>> {
  return toOutcome(submit(answerInput.parse(input)));
}

async function submit({ requestId, runId, itemVersionId, response }: z.infer<typeof answerInput>) {
  const result = await callDatabase("submit_activity", {
    p_request_id: requestId,
    p_session_progress_id: runId,
    p_item_version_id: itemVersionId,
    p_response: response,
  });
  refreshPages();
  return answerResult.parse(result);
}

const finishInput = z.object({
  requestId: z.uuid(),
  runId: z.uuid(),
  reflection: z.string().max(280),
});

export async function finishSession(input: z.infer<typeof finishInput>): Promise<Outcome<void>> {
  return toOutcome(finish(finishInput.parse(input)));
}

async function finish({ requestId, runId, reflection }: z.infer<typeof finishInput>) {
  await callDatabase("complete_session", {
    p_request_id: requestId,
    p_session_progress_id: runId,
    p_reflection_note: reflection === "" ? null : reflection,
  });
  refreshPages();
}
