import "server-only";
import { cache } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import { createClient, getAuthConfig, requireAccount } from "@/auth/server";
import { readAssessments, readAttempt, readAttemptResult } from "./assessment";
import { readDashboard } from "./dashboard";
import { readLesson, type Lesson } from "./lesson-data";
import { readReviewQueue } from "./reviews";
import { refusalOf, RefusedError } from "./refusals";

/** A database client that acts as the signed-in learner. */
async function learnerClient() {
  await requireAccount("ready");
  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  return createClient(config);
}

/**
 * Calls a database function as the signed-in learner. The database decides what the learner
 * may see or change, so callers never send a learner ID.
 */
export async function callDatabase(name: string, args: Record<string, unknown> = {}) {
  const supabase = await learnerClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const refusal = refusalOf(error);
    if (refusal) throw new RefusedError(refusal);
    // The message can repeat input, so log the code only.
    console.error("Database call failed", { name, code: error.code });
    throw new Error(`${name} failed`);
  }
  return data as unknown;
}

export const getDashboard = cache(async () => readDashboard(await callDatabase("get_dashboard")));

/**
 * For parts of a page that may be missing. Null means unknown, so never show it as zero or empty.
 */
export async function orUnknown<Value>(work: Promise<Value>): Promise<Value | null> {
  try {
    return await work;
  } catch (error) {
    // Redirects are thrown too and must go on.
    unstable_rethrow(error);
    console.error("Part of a page is missing", error instanceof Error ? error.message : error);
    return null;
  }
}

/** The access rules return only the learner's own mistakes. */
export const getReviewQueue = cache(async () => {
  const supabase = await learnerClient();
  const { data, error } = await supabase
    .from("mistake_log")
    .select("id, next_review_at, error_patterns(label)")
    .not("next_review_at", "is", null);
  if (error) throw new Error(`Could not read the review queue: ${error.code}`);
  return readReviewQueue(data);
});

export const getAssessments = cache(async (unitCode: string) =>
  readAssessments(await callDatabase("get_assessments", { p_unit_code: unitCode })),
);

/** Only for an attempt that is already open. Starting one is the learner's own decision. */
export const resumeAttempt = async (formId: number) =>
  readAttempt(await callDatabase("start_attempt", { p_form_id: formId }));

export const getAttemptResult = async (attemptId: string) =>
  readAttemptResult(await callDatabase("get_attempt_result", { p_attempt_id: attemptId }));

export async function getLesson(unitCode: string, number: number): Promise<Lesson | null> {
  const stored = await callDatabase("get_session", {
    p_unit_code: unitCode,
    p_session_no: number,
  });
  return stored === null ? null : readLesson(stored, number);
}

const recordingLinkSeconds = 3 * 60 * 60;

/** A temporary link. The access rules only allow recordings of the learner's own attempts. */
export async function getRecordingLink(path: string): Promise<string | null> {
  const supabase = await learnerClient();
  const { data, error } = await supabase.storage
    .from("listening")
    .createSignedUrl(path, recordingLinkSeconds);
  if (error) {
    console.error("Recording link failed", { status: error.status });
    return null;
  }
  return data.signedUrl;
}
