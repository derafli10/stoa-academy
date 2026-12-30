import { describe, expect, it } from "vitest";
import {
  currentUnit,
  formatDay,
  nextSession,
  readDashboard,
  type SessionSummary,
  type UnitSummary,
} from "./dashboard";

const session = (number: number, status: SessionSummary["status"] = "not_started") => ({
  number,
  title: `Fake ${number}`,
  focus: "Palsu",
  minutes: 20,
  status,
});
const unit = (
  unitCode: string,
  sessions: SessionSummary[],
  { isOpen = true, status = "not_started" }: Partial<Pick<UnitSummary, "isOpen" | "status">> = {},
) => ({ unitCode, title: "Fake unit", summary: "Zorp", isOpen, status, sessions });

describe("nextSession", () => {
  it("suggests the open session, then the first new one, then nothing", () => {
    expect(nextSession([session(1), session(2, "in_progress")])?.number).toBe(2);
    expect(nextSession([session(1, "completed"), session(2), session(3)])?.number).toBe(2);
    expect(nextSession([session(1, "completed")])).toBeUndefined();
  });
});

describe("currentUnit", () => {
  it("is the first open unit that is not completed", () => {
    const units = [
      unit("P1-U001", [session(1, "completed")], { status: "completed" }),
      unit("P1-U002", [session(1)]),
      unit("P1-U003", [session(1)]),
    ];
    expect(currentUnit(units)?.unitCode).toBe("P1-U002");
  });

  it("stays on a unit whose sessions are done until its test is sent", () => {
    const units = [
      unit("P1-U001", [session(1, "completed")], { status: "in_progress" }),
      unit("P1-U002", [session(1)]),
    ];
    expect(currentUnit(units)?.unitCode).toBe("P1-U001");
  });

  it("prefers a unit where a session is still open", () => {
    const units = [
      unit("P1-U001", [session(1)]),
      unit("P1-U002", [session(1), session(2, "in_progress")]),
    ];
    expect(currentUnit(units)?.unitCode).toBe("P1-U002");
  });

  it("stays on the last open unit when everything open is done", () => {
    const units = [
      unit("P1-U001", [session(1, "completed")], { status: "completed" }),
      unit("P1-U002", [session(1, "completed")], { status: "completed" }),
      unit("P1-U003", [session(1)], { isOpen: false }),
    ];
    expect(currentUnit(units)?.unitCode).toBe("P1-U002");
    expect(currentUnit([])).toBeUndefined();
  });
});

describe("readDashboard", () => {
  it("accepts the result of the database function", () => {
    const stored = {
      units: [unit("P1-U001", [session(1)])],
      reviews: { count: 1, nextAt: "2026-03-02T10:00:00.123456+00:00" },
    };
    expect(readDashboard(stored)).toEqual(stored);
  });

  it("refuses anything else", () => {
    expect(() => readDashboard({ units: [{ unitCode: "P1-U001" }], reviews: null })).toThrow();
  });
});

describe("formatDay", () => {
  it("uses the learner's own time zone", () => {
    const lateEvening = "2026-03-01T20:00:00+00:00";
    expect(formatDay(lateEvening, "UTC")).toBe("Minggu, 1 Maret");
    expect(formatDay(lateEvening, "Asia/Jakarta")).toBe("Senin, 2 Maret");
  });

  it("still shows a date when the server does not know the time zone", () => {
    expect(formatDay("2026-03-01T10:00:00Z", "Mars/Olympus")).toBe("Minggu, 1 Maret");
  });
});
