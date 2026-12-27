import { z } from "zod";
import type { Question } from "./lesson";
import { answerTexts, promptSchema, toQuestion } from "./lesson-data";

const assessmentsSchema = z.array(
  z.object({
    formId: z.number().int(),
    form: z.string().length(1),
    status: z.enum(["locked", "not_started", "in_progress", "completed"]),
    questionCount: z.number().int(),
    /** Only set while a later form waits for its date. */
    opensAt: z.string().nullable(),
    attemptId: z.uuid().nullable(),
    rawScore: z.number().int().nullable(),
    maxScore: z.number().int().nullable(),
  }),
);
export type Assessment = z.infer<typeof assessmentsSchema>[number];

/** Checks the result of the database function get_assessments. */
export const readAssessments = (stored: unknown): Assessment[] => assessmentsSchema.parse(stored);

const domainSchema = z.enum(["LIS", "REA", "GRA", "VOC"]);
export type AssessmentDomain = z.infer<typeof domainSchema>;

const itemSchema = z.object({
  itemVersionId: z.number().int(),
  domain: domainSchema,
  responseType: z.enum(["choice", "text"]),
  prompt: promptSchema,
  // Recordings have no storage yet, so a scorable recording must fail here and not be hidden.
  stimulus: z
    .discriminatedUnion("kind", [
      z.object({
        kind: z.literal("text"),
        isScorable: z.boolean(),
        body: z.object({ text: z.string() }),
      }),
      z.object({ kind: z.literal("audio"), isScorable: z.literal(false) }),
    ])
    .nullable(),
  response: z.string().nullable(),
});
type Item = z.infer<typeof itemSchema>;

const attemptSchema = z.object({ attemptId: z.uuid(), items: z.array(itemSchema) });

export type AttemptQuestion = Readonly<{
  itemVersionId: number;
  question: Question;
  /** Empty when the learner has not answered. */
  response: string;
}>;
export type Section = Readonly<{
  domain: AssessmentDomain;
  passage?: string;
  isScorable: boolean;
  questions: readonly AttemptQuestion[];
}>;
export type Attempt = Readonly<{ attemptId: string; sections: readonly Section[] }>;

const passageOf = ({ stimulus }: Item) =>
  stimulus?.kind === "text" ? stimulus.body.text : undefined;
const isScorable = ({ stimulus }: Item) => stimulus?.isScorable ?? true;
const questionOf = ({ itemVersionId, prompt }: Item) => toQuestion(String(itemVersionId), prompt);

/** Checks the result of the database function start_attempt. */
export function readAttempt(stored: unknown): Attempt {
  const { attemptId, items } = attemptSchema.parse(stored);
  const sections: (Omit<Section, "questions"> & { questions: AttemptQuestion[] })[] = [];
  for (const item of items) {
    const passage = passageOf(item);
    let section = sections.at(-1);
    if (
      !section ||
      section.domain !== item.domain ||
      section.passage !== passage ||
      section.isScorable !== isScorable(item)
    ) {
      section = {
        domain: item.domain,
        isScorable: isScorable(item),
        questions: [],
        ...(passage !== undefined && { passage }),
      };
      sections.push(section);
    }
    section.questions.push({
      itemVersionId: item.itemVersionId,
      question: questionOf(item),
      response: item.response ?? "",
    });
  }
  return { attemptId, sections };
}

const isAnswered = ({ response }: AttemptQuestion) => response.trim() !== "";

/** Where a learner continues. The number of sections stands for the last screen. */
export function firstOpenSection(sections: readonly Section[]): number {
  if (!sections.some(({ questions }) => questions.some(isAnswered))) return 0;
  const open = sections.findIndex(
    (section) => section.isScorable && !section.questions.every(isAnswered),
  );
  return open === -1 ? sections.length : open;
}

const resultSchema = z.object({
  rawScore: z.number().int(),
  maxScore: z.number().int(),
  items: z.array(
    itemSchema.extend({
      status: z.enum(["answered", "omitted", "invalid", "not_scorable"]),
      isCorrect: z.boolean().nullable(),
      awardedPoints: z.number().int(),
      maxPoints: z.number().int(),
      correctAnswers: z.array(z.string()),
      rationale: z.string(),
    }),
  ),
});

export type ResultQuestion = Readonly<{
  itemVersionId: number;
  question: Question;
  /** Null when the learner skipped the question. */
  response: string | null;
  isCorrect: boolean;
  correctAnswers: readonly string[];
  rationale: string;
}>;
export type DomainResult = Readonly<{
  domain: AssessmentDomain;
  /** Null means not assessed. It is never shown as zero. */
  score: Readonly<{ correct: number; total: number }> | null;
  reason: "noRecording" | "noAnswer" | null;
  passages: readonly string[];
  questions: readonly ResultQuestion[];
}>;
export type AttemptResult = Readonly<{
  rawScore: number;
  maxScore: number;
  domains: readonly DomainResult[];
}>;

/** Checks the result of submit_attempt and get_attempt_result, and groups it by domain. */
export function readAttemptResult(stored: unknown): AttemptResult {
  const { rawScore, maxScore, items } = resultSchema.parse(stored);
  const domains = [...new Set(items.map(({ domain }) => domain))].map((domain): DomainResult => {
    const scored = items.filter((item) => item.domain === domain && item.status !== "not_scorable");
    const counted = scored.filter(({ status }) => status !== "invalid");
    const sum = (points: (item: (typeof counted)[number]) => number) =>
      counted.reduce((total, item) => total + points(item), 0);
    const hasEvidence = scored.some(({ status }) => status === "answered");
    return {
      domain,
      score: hasEvidence
        ? {
            correct: sum(({ awardedPoints }) => awardedPoints),
            total: sum(({ maxPoints }) => maxPoints),
          }
        : null,
      reason: hasEvidence ? null : scored.length === 0 ? "noRecording" : "noAnswer",
      passages: [...new Set(scored.flatMap((item) => passageOf(item) ?? []))],
      questions: scored.map((item) => {
        const question = questionOf(item);
        return {
          itemVersionId: item.itemVersionId,
          question,
          response:
            item.response === null ? null : (answerTexts(question, [item.response])[0] ?? null),
          isCorrect: item.isCorrect === true,
          correctAnswers: answerTexts(question, item.correctAnswers),
          rationale: item.rationale,
        };
      }),
    };
  });
  return { rawScore, maxScore, domains };
}
