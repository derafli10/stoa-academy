/** What the browser receives for a session. It never includes an answer key. */
export type Question = Readonly<{
  itemKey: string;
  instruction: string;
  instructionTranslation: string;
  stem: string;
  /** Present for multiple choice. Without options, the learner types an answer. */
  options?: readonly Readonly<{ code: string; text: string }>[];
}>;

export type Block = Readonly<
  { key: string; title: string } & (
    | { type: "text"; paragraphs: readonly string[]; translation?: string }
    | { type: "vocabulary"; words: readonly Readonly<{ term: string; meaning: string }>[] }
    | { type: "tip"; explanation: string; wrong: string; right: string }
    | { type: "listening"; intro: string; script: string }
    | { type: "quiz"; question: Question; passage?: string }
    | { type: "speaking"; prompt: string; translation: string; checklist: readonly string[] }
    | {
        type: "writing";
        prompt: string;
        translation: string;
        minWords: number;
        maxWords: number;
        checklist: readonly string[];
      }
  )
>;

export type Session = Readonly<{
  sessionKey: string;
  number: number;
  title: string;
  focus: string;
  minutes: number;
  objective: string;
  blocks: readonly Block[];
}>;

export type Unit = Readonly<{
  slug: string;
  title: string;
  summary: string;
  sessions: readonly Session[];
}>;

export const questionKeys = (session: Session) =>
  session.blocks.flatMap((block) => (block.type === "quiz" ? [block.question.itemKey] : []));
