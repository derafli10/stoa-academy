import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  completeSession,
  deleteDraft,
  emptyProgress,
  goToStep,
  missingAnswers,
  nextSessionKey,
  openSession,
  parseProgress,
  saveDraft,
  scoreOf,
  sessionStatus,
  type AnswerResult,
} from "./progress";

const now = new Date("2026-03-01T10:00:00.000Z");
const first = "STOA-P1-U099-S01";
const second = "STOA-P1-U099-S02";
const question = "STOA-P1-U099-S01-QST-001";

const right: AnswerResult = {
  isCorrect: true,
  correctAnswers: ["Yes"],
  rationale: "Because.",
  isMistake: false,
};
const wrong: AnswerResult = { ...right, isCorrect: false, isMistake: true };
const started = openSession(emptyProgress, first);

describe("a session", () => {
  it("starts at the first step", () => {
    expect(started.sessions[first]).toEqual({
      status: "in_progress",
      step: 0,
      answers: {},
      reflection: "",
    });
  });

  it("resumes at the saved step with earlier answers", () => {
    const later = answerQuestion(goToStep(started, first, 3), first, question, "b", right, now);
    expect(openSession(later, first)).toEqual(later);
  });

  it("starts fresh when a completed session is opened again", () => {
    const done = completeSession(goToStep(started, first, 3), first, [], "Note");
    expect(openSession(done, first).sessions[first]).toMatchObject({
      status: "in_progress",
      step: 0,
      reflection: "",
    });
  });

  it("does not change the previous state", () => {
    const before = structuredClone(started);
    answerQuestion(started, first, question, "a", wrong, now);
    goToStep(started, first, 2);
    expect(started).toEqual(before);
  });

  it("cannot finish while a required question is unanswered", () => {
    expect(missingAnswers(started, first, [question])).toEqual([question]);
    expect(() => completeSession(started, first, [question], "")).toThrow(
      "required questions are missing",
    );
  });

  it("can finish after a wrong answer, because practice is not mastery", () => {
    const answered = answerQuestion(started, first, question, "a", wrong, now);
    expect(missingAnswers(answered, first, [question])).toEqual([]);
    const done = completeSession(answered, first, [question], "  Note  ");
    expect(done.sessions[first]).toMatchObject({ status: "completed", reflection: "Note" });
  });

  it("limits the reflection to 280 characters", () => {
    const done = completeSession(started, first, [], "x".repeat(300));
    expect(done.sessions[first]?.reflection).toHaveLength(280);
  });
});

describe("answers", () => {
  it("keep the latest answer and count the tries", () => {
    const twice = answerQuestion(
      answerQuestion(started, first, question, "a", wrong, now),
      first,
      question,
      "b",
      right,
      now,
    );
    expect(twice.sessions[first]?.answers[question]).toEqual({
      response: "b",
      isCorrect: true,
      correctAnswers: ["Yes"],
      rationale: "Because.",
      tries: 2,
    });
    expect(scoreOf(twice, first, [question, "other"])).toEqual({ correct: 1, total: 2 });
  });

  it("schedule a mistake for the next day and keep it after a correct retry", () => {
    const missed = answerQuestion(started, first, question, "a", wrong, now);
    expect(missed.mistakes).toEqual({
      [question]: { wrongCount: 1, nextReviewAt: "2026-03-02T10:00:00.000Z" },
    });
    expect(answerQuestion(missed, first, question, "b", right, now).mistakes).toEqual(
      missed.mistakes,
    );
    expect(answerQuestion(missed, first, question, "a", wrong, now).mistakes[question]).toMatchObject(
      { wrongCount: 2 },
    );
  });

  it("do not schedule a wrong answer without a clear cause", () => {
    const missed = answerQuestion(
      started,
      first,
      question,
      "c",
      { ...wrong, isMistake: false },
      now,
    );
    expect(missed.mistakes).toEqual({});
  });
});

describe("the learning path", () => {
  const keys = [first, second];

  it("suggests the open session, then the next one, then nothing", () => {
    expect(nextSessionKey(emptyProgress, keys)).toBe(first);
    const done = completeSession(started, first, [], "");
    expect(nextSessionKey(done, keys)).toBe(second);
    expect(nextSessionKey(openSession(done, first), keys)).toBe(first);
    expect(nextSessionKey(completeSession(openSession(done, second), second, [], ""), keys)).toBe(
      null,
    );
  });

  it("knows the status of each session", () => {
    expect(sessionStatus(emptyProgress, first)).toBe("not_started");
    expect(sessionStatus(started, first)).toBe("in_progress");
  });
});

describe("writing drafts", () => {
  it("are saved and can be deleted", () => {
    const saved = saveDraft(emptyProgress, "draft", "My day");
    expect(saved.drafts).toEqual({ draft: "My day" });
    expect(deleteDraft(saved, "draft").drafts).toEqual({});
  });
});

describe("stored progress", () => {
  it("survives saving and loading", () => {
    const answered = answerQuestion(started, first, question, "a", wrong, now);
    expect(parseProgress(JSON.stringify(answered))).toEqual(answered);
  });

  it.each([null, "", "not json", "[]", '{"version":0}', '{"version":1,"sessions":{"x":{}}}'])(
    "falls back to a fresh start for %j",
    (stored) => {
      expect(parseProgress(stored)).toEqual(emptyProgress);
    },
  );
});
