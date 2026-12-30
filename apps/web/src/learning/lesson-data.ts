import { z } from "zod";
import type { Block, Question, Session } from "./lesson";
import type { SavedAnswer, SavedSession } from "./progress";

/** The agreed form of a published session. Question texts live in their own item versions. */
const base = { key: z.string().min(1), title: z.string().min(1) };
const text = z.string().min(1);
const blockSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("text"),
    paragraphs: z.array(text).min(1),
    translation: text.optional(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("vocabulary"),
    words: z.array(z.strictObject({ term: text, meaning: text })).min(1),
  }),
  z.strictObject({ ...base, type: z.literal("tip"), text, wrong: text, right: text }),
  z.strictObject({ ...base, type: z.literal("listening"), intro: text, script: text }),
  z.strictObject({ ...base, type: z.literal("quiz"), itemKey: text }),
  z.strictObject({
    ...base,
    type: z.literal("speaking"),
    prompt: text,
    translation: text,
    checklist: z.array(text),
  }),
  z.strictObject({
    ...base,
    type: z.literal("writing"),
    itemKey: text,
    translation: text,
    checklist: z.array(text),
  }),
]);

export const sessionPayloadSchema = z.strictObject({
  title: text,
  focus: text,
  minutes: z.number().int().positive(),
  objective: text,
  blocks: z.array(blockSchema).min(1),
});
export type SessionPayload = z.infer<typeof sessionPayloadSchema>;

export const promptSchema = z.object({
  instruction: z.string().optional(),
  instructionTranslation: z.string().optional(),
  stem: text,
  options: z.array(z.object({ code: text, text })).optional(),
  minWords: z.number().optional(),
  maxWords: z.number().optional(),
});
const itemSchema = z.object({
  itemKey: text,
  itemVersionId: z.number().int(),
  passage: z.string().nullable(),
  prompt: promptSchema,
});

const lessonSchema = z.object({
  sessionId: z.number().int(),
  payload: sessionPayloadSchema,
  hasNext: z.boolean(),
  items: z.array(itemSchema),
  run: z
    .object({
      id: z.uuid(),
      status: z.enum(["in_progress", "completed"]),
      lastBlockKey: z.string().nullable(),
      reflection: z.string().nullable(),
      answers: z.array(
        z.object({
          itemVersionId: z.number().int(),
          response: z.string(),
          isCorrect: z.boolean(),
          tries: z.number().int(),
          correctAnswers: z.array(z.string()),
          rationale: z.string(),
        }),
      ),
    })
    .nullable(),
});

export type Lesson = Readonly<{
  sessionId: number;
  session: Session;
  hasNext: boolean;
  itemVersions: Readonly<Record<string, number>>;
  /** The version of each writing task, by block key. */
  writingVersions: Readonly<Record<string, number>>;
  run: Readonly<{ id: string; saved: SavedSession }> | null;
}>;

/** Saved as the position when the learner reaches the last screen. */
export const finishPosition = "finish";

/** Turns the result of the database function get_session into a lesson for the screen. */
export function readLesson(stored: unknown, number: number): Lesson {
  const { sessionId, payload, hasNext, items, run } = lessonSchema.parse(stored);
  const find = (itemKey: string) => {
    const item = items.find((entry) => entry.itemKey === itemKey);
    if (!item) throw new Error(`The session has no question ${itemKey}`);
    return item;
  };
  const blocks = payload.blocks.map((block): Block => {
    if (block.type === "quiz") {
      const item = find(block.itemKey);
      return {
        key: block.key,
        title: block.title,
        type: "quiz",
        question: toQuestion(item.itemKey, item.prompt),
        ...(item.passage !== null && { passage: item.passage }),
      };
    }
    if (block.type === "writing") {
      const { itemKey, ...rest } = block;
      const { stem, minWords = 0, maxWords = 0 } = find(itemKey).prompt;
      return { ...rest, prompt: stem, minWords, maxWords };
    }
    if (block.type === "text") {
      const { translation, ...rest } = block;
      return { ...rest, ...(translation !== undefined && { translation }) };
    }
    return block;
  });

  const answers: Record<string, SavedAnswer> = {};
  for (const { itemVersionId, correctAnswers, ...answer } of run?.answers ?? []) {
    const item = items.find((entry) => entry.itemVersionId === itemVersionId);
    if (!item) continue;
    answers[item.itemKey] = {
      ...answer,
      correctAnswers: answerTexts(toQuestion(item.itemKey, item.prompt), correctAnswers),
    };
  }

  return {
    sessionId,
    hasNext,
    session: {
      sessionKey: String(sessionId),
      number,
      title: payload.title,
      focus: payload.focus,
      minutes: payload.minutes,
      objective: payload.objective,
      blocks,
    },
    itemVersions: Object.fromEntries(items.map((item) => [item.itemKey, item.itemVersionId])),
    writingVersions: Object.fromEntries(
      payload.blocks.flatMap((block) =>
        block.type === "writing" ? [[block.key, find(block.itemKey).itemVersionId]] : [],
      ),
    ),
    run: run && {
      id: run.id,
      saved: {
        status: run.status,
        step:
          run.lastBlockKey === finishPosition
            ? blocks.length
            : Math.max(
                0,
                blocks.findIndex(({ key }) => key === run.lastBlockKey),
              ),
        answers,
        reflection: run.reflection ?? "",
      },
    },
  };
}

export function toQuestion(itemKey: string, prompt: z.infer<typeof promptSchema>): Question {
  return {
    itemKey,
    instruction: prompt.instruction ?? "",
    instructionTranslation: prompt.instructionTranslation ?? "",
    stem: prompt.stem,
    ...(prompt.options && { options: prompt.options }),
  };
}

/** Learners see the text of an option, never its code. */
export function answerTexts({ options }: Question, answers: readonly string[]): string[] {
  return answers.map(
    (answer) => options?.find(({ code }) => code === answer)?.text ?? answer,
  );
}
