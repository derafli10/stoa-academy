import { describe, expect, it } from "vitest";
import type { Assessment } from "./assessment";
import type { SessionSummary } from "./dashboard";
import { nextAction } from "./next-action";

const sessions = (...statuses: SessionSummary["status"][]) =>
  statuses.map((status, index) => ({
    number: index + 1,
    title: `Fake ${index + 1}`,
    focus: "Palsu",
    minutes: 20,
    status,
  }));
const test = (form: string, status: Assessment["status"], opensAt: string | null = null) => ({
  formId: form.charCodeAt(0),
  form,
  status,
  questionCount: 5,
  opensAt,
  attemptId: null,
  rawScore: null,
  maxScore: null,
});
const allDone = sessions("completed", "completed");
const friday = "2027-01-01T03:00:00Z";
const newTests = [test("A", "not_started"), test("B", "locked")];

describe("nextAction", () => {
  it("starts with the first session of a new learner", () => {
    const action = nextAction({
      sessions: sessions("not_started", "not_started"),
      assessments: newTests,
      dueReviews: 0,
    });
    expect(action).toMatchObject({ kind: "session", isFirst: true, isResumed: false });
    expect(action).toMatchObject({ session: { number: 1 } });
  });

  it("returns to an open session before anything else", () => {
    const action = nextAction({
      sessions: sessions("completed", "in_progress"),
      assessments: [test("A", "in_progress")],
      dueReviews: 3,
    });
    expect(action).toMatchObject({ kind: "session", isResumed: true, session: { number: 2 } });
  });

  it("returns to an open test before reviews", () => {
    expect(
      nextAction({ sessions: allDone, assessments: [test("A", "in_progress")], dueReviews: 3 }),
    ).toEqual({ kind: "test", form: "A", isResumed: true });
  });

  it("puts due reviews before a new session, also when their number is unknown", () => {
    const open = sessions("completed", "not_started");
    expect(nextAction({ sessions: open, assessments: newTests, dueReviews: 2 })).toEqual({
      kind: "review",
      count: 2,
    });
    expect(nextAction({ sessions: open, assessments: newTests, dueReviews: null })).toEqual({
      kind: "review",
      count: null,
    });
  });

  it("continues with the next session when nothing is due", () => {
    expect(
      nextAction({
        sessions: sessions("completed", "not_started"),
        assessments: newTests,
        dueReviews: 0,
      }),
    ).toMatchObject({ kind: "session", isFirst: false, session: { number: 2 } });
  });

  it("opens the first test after the last session", () => {
    expect(nextAction({ sessions: allDone, assessments: newTests, dueReviews: 0 })).toEqual({
      kind: "test",
      form: "A",
      isResumed: false,
    });
  });

  it("waits for the second test, then opens it", () => {
    const sent = test("A", "completed");
    expect(
      nextAction({
        sessions: allDone,
        assessments: [sent, test("B", "locked", friday)],
        dueReviews: 0,
      }),
    ).toEqual({ kind: "wait", form: "B", opensAt: friday });
    expect(
      nextAction({ sessions: allDone, assessments: [sent, test("B", "not_started")], dueReviews: 0 }),
    ).toEqual({ kind: "test", form: "B", isResumed: false });
  });

  it("is done after the last test, or when the unit has no tests", () => {
    const sent = [test("A", "completed"), test("B", "completed")];
    expect(nextAction({ sessions: allDone, assessments: sent, dueReviews: 0 })).toEqual({
      kind: "done",
      hasTests: true,
    });
    expect(nextAction({ sessions: allDone, assessments: [], dueReviews: 0 })).toEqual({
      kind: "done",
      hasTests: false,
    });
  });

  it("does not call a unit done when the tests could not be loaded", () => {
    expect(nextAction({ sessions: allDone, assessments: null, dueReviews: 0 })).toEqual({
      kind: "unknown",
    });
    expect(
      nextAction({ sessions: sessions("not_started"), assessments: null, dueReviews: 0 }),
    ).toMatchObject({ kind: "session" });
  });
});
