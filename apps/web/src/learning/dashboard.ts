import { z } from "zod";

const status = z.enum(["not_started", "in_progress", "completed"]);
const sessionSchema = z.object({
  number: z.number().int(),
  title: z.string(),
  focus: z.string(),
  minutes: z.number(),
  status,
});
const unitSchema = z.object({
  unitCode: z.string(),
  title: z.string(),
  summary: z.string(),
  isOpen: z.boolean(),
  status,
  sessions: z.array(sessionSchema),
});
const dashboardSchema = z.object({
  units: z.array(unitSchema),
  reviews: z.object({ count: z.number().int(), nextAt: z.string().nullable() }),
});

export type SessionSummary = z.infer<typeof sessionSchema>;
export type UnitSummary = z.infer<typeof unitSchema>;
export type Reviews = z.infer<typeof dashboardSchema>["reviews"];

/** Checks the result of the database function get_dashboard. */
export const readDashboard = (stored: unknown) => dashboardSchema.parse(stored);

/** The open session comes first, then the first new one. */
export function nextSession(sessions: readonly SessionSummary[]): SessionSummary | undefined {
  return (
    sessions.find((session) => session.status === "in_progress") ??
    sessions.find((session) => session.status === "not_started")
  );
}

/**
 * Where to continue: an open session first, then the first unit that is not completed.
 * A unit is completed only after its first test is sent, so finished sessions are not enough.
 */
export function currentUnit(units: readonly UnitSummary[]): UnitSummary | undefined {
  const open = units.filter(({ isOpen }) => isOpen);
  return (
    open.find(({ sessions }) => nextSession(sessions)?.status === "in_progress") ??
    open.find(({ status }) => status !== "completed") ??
    open.at(-1)
  );
}

/** Pass a time zone on the server. The browser already knows the learner's own. */
export function formatDay(date: string, timeZone?: string): string {
  const day = { weekday: "long", day: "numeric", month: "long" } as const;
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("id-ID", options).format(new Date(date));
  try {
    return format({ ...day, ...(timeZone !== undefined && { timeZone }) });
  } catch {
    return format({ ...day, timeZone: "Asia/Jakarta" });
  }
}
