import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient, getAuthConfig, requireAccount } from "@/auth/server";
import { readDashboard } from "./dashboard";
import { readLesson, type Lesson } from "./lesson-data";
import { refusalOf, RefusedError } from "./refusals";

/**
 * Calls a database function as the signed-in learner. The database decides what the learner
 * may see or change, so callers never send a learner ID.
 */
export async function callDatabase(name: string, args: Record<string, unknown> = {}) {
  await requireAccount("ready");
  const config = getAuthConfig();
  if (!config) redirect("/masuk");
  const supabase = await createClient(config);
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

export async function getLesson(unitCode: string, number: number): Promise<Lesson | null> {
  const stored = await callDatabase("get_session", {
    p_unit_code: unitCode,
    p_session_no: number,
  });
  return stored === null ? null : readLesson(stored, number);
}
