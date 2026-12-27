import "server-only";
import { findErrorPattern, scoreResponse, type DiagnosableItem } from "@stoa/assessment-engine";
import type { ErrorPattern } from "@stoa/shared-types";
import type { Question, Unit } from "./lesson";
import type { AnswerResult } from "./progress";

/**
 * Invented sample lessons about a robot, used to try the interface without a database.
 * They are not Stoa course content. Real items and keys must never be added here (ADR-0002).
 */
type SampleItem = DiagnosableItem & Readonly<{ question: Question; rationale: string }>;

const affirmative = "grammar.tense.present_simple.affirmative";
const missingS: ErrorPattern = { conceptKey: affirmative, errorCode: "verb_form_missing_s" };
const beWithVerb: ErrorPattern = { conceptKey: affirmative, errorCode: "be_with_base_verb" };
const wrongDo: ErrorPattern = {
  conceptKey: "grammar.tense.present_simple.negative",
  errorCode: "do_does_agreement",
};

type ChoiceInput = {
  key: string;
  domain: SampleItem["domain"];
  stem: string;
  options: [string, string, string];
  correct: "a" | "b" | "c";
  rationale: string;
  errorMap?: SampleItem["errorMap"];
};
const choice = ({ key, domain, stem, options, correct, rationale, errorMap }: ChoiceInput) => ({
  question: {
    itemKey: key,
    instruction: "Choose the best answer.",
    instructionTranslation: "Pilih jawaban yang paling tepat.",
    stem,
    options: options.map((text, index) => ({ code: "abc".charAt(index), text })),
  },
  domain,
  key: { type: "choice", correctOption: correct, maxPoints: 1 } as const,
  errorMap: errorMap ?? {},
  rationale,
});

const items: readonly SampleItem[] = [
  choice({
    key: "STOA-P1-U099-S01-QST-001",
    domain: "VOC",
    stem: "Bipo has 100% power now. He can ___ his cable.",
    options: ["unplug", "charge", "oil"],
    correct: "a",
    rationale: "Baterainya sudah penuh, jadi Bipo mencabut kabelnya. “Unplug” berarti mencabut kabel.",
  }),
  choice({
    key: "STOA-P1-U099-S01-QST-002",
    domain: "GRA",
    stem: "Bipo ___ his battery every night.",
    options: ["charge", "charges", "is charge"],
    correct: "b",
    rationale: "Bipo sama dengan “he”, jadi kata kerjanya memakai -s: charges.",
    errorMap: { a: missingS, c: beWithVerb },
  }),
  choice({
    key: "STOA-P1-U099-S02-QST-001",
    domain: "REA",
    stem: "Where is the robot class?",
    options: ["In the blue garage", "In the kitchen", "On the roof"],
    correct: "a",
    rationale: "Pengumuman menulis “in the blue garage”.",
  }),
  choice({
    key: "STOA-P1-U099-S02-QST-002",
    domain: "REA",
    stem: "What must every robot bring?",
    options: ["A hat", "A spare battery", "A ball"],
    correct: "b",
    rationale: "Lihat kalimat “Please bring a spare battery”.",
  }),
  choice({
    key: "STOA-P1-U099-S03-QST-001",
    domain: "LIS",
    stem: "What time does the robot race start?",
    options: ["At two", "At four", "At ten"],
    correct: "b",
    rationale: "Pembicara berkata “The race starts at four”.",
  }),
  choice({
    key: "STOA-P1-U099-S03-QST-002",
    domain: "LIS",
    stem: "Where do the robots meet?",
    options: ["Next to the lake", "Behind the school", "At the station"],
    correct: "a",
    rationale: "Pembicara berkata “Meet next to the lake”.",
  }),
  choice({
    key: "STOA-P1-U099-S04-QST-001",
    domain: "GRA",
    stem: "Bipo ___ like rain.",
    options: ["do not", "does not", "not"],
    correct: "b",
    rationale: "Untuk he, she, dan it, kalimat negatif memakai “does not”.",
    errorMap: {
      a: wrongDo,
      c: {
        conceptKey: "grammar.tense.present_simple.negative",
        errorCode: "auxiliary_missing",
      },
    },
  }),
  {
    question: {
      itemKey: "STOA-P1-U099-S04-QST-002",
      instruction: "Write the correct form of the verb: dance.",
      instructionTranslation: "Tulis bentuk yang benar dari kata kerja: dance.",
      stem: "Every morning, Bipo ___ in the kitchen.",
    },
    domain: "GRA",
    key: { type: "text", acceptedAnswers: ["dances"], maxPoints: 1 },
    errorMap: { dance: missingS, "is dance": beWithVerb },
    rationale: "Bipo sama dengan “he”, jadi dance menjadi dances.",
  },
];

export const sampleItems: Readonly<Record<string, SampleItem>> = Object.fromEntries(
  items.map((item) => [item.question.itemKey, item]),
);

function quiz(itemKey: string, passage?: string) {
  const item = sampleItems[itemKey];
  if (!item) throw new Error(`Unknown sample question: ${itemKey}`);
  return {
    key: itemKey,
    title: "Latihan",
    type: "quiz" as const,
    question: item.question,
    ...(passage !== undefined && { passage }),
  };
}

const notice =
  "ROBOT CLASS. Every Saturday at nine in the blue garage. Please bring a spare battery. The class is free for small robots.";

export const sampleUnit: Unit = {
  slug: "contoh",
  title: "A robot's day",
  summary: "Ikuti hari Bipo, robot kecil yang rajin, sambil mencoba cara belajar di Stoa.",
  sessions: [
    {
      sessionKey: "STOA-P1-U099-S01",
      number: 1,
      title: "Meet Bipo",
      focus: "Kosakata kegiatan harian",
      minutes: 5,
      objective: "Kamu bisa memakai beberapa kata kerja untuk menceritakan kegiatan Bipo.",
      blocks: [
        {
          key: "intro",
          type: "text",
          title: "Hello, Bipo!",
          paragraphs: [
            "This is Bipo. He is a small robot. He lives in a kitchen.",
            "At night, Bipo charges his battery. In the morning, he unplugs his cable and says hello.",
          ],
          translation:
            "Ini Bipo. Dia robot kecil yang tinggal di dapur. Pada malam hari dia mengisi baterai. Pada pagi hari dia mencabut kabelnya dan menyapa.",
        },
        {
          key: "words",
          type: "vocabulary",
          title: "Kata baru",
          words: [
            { term: "charge", meaning: "mengisi daya" },
            { term: "unplug", meaning: "mencabut kabel" },
            { term: "oil", meaning: "memberi minyak" },
            { term: "spare battery", meaning: "baterai cadangan" },
          ],
        },
        quiz("STOA-P1-U099-S01-QST-001"),
        {
          key: "tip",
          type: "tip",
          title: "Tambahkan -s",
          explanation:
            "Dalam bahasa Indonesia, kata kerja tidak berubah. Dalam bahasa Inggris, kata kerja untuk he, she, dan it memakai -s.",
          wrong: "Bipo live in a kitchen.",
          right: "Bipo lives in a kitchen.",
        },
        quiz("STOA-P1-U099-S01-QST-002"),
      ],
    },
    {
      sessionKey: "STOA-P1-U099-S02",
      number: 2,
      title: "Read a robot notice",
      focus: "Membaca pengumuman pendek",
      minutes: 4,
      objective: "Kamu bisa menemukan tempat dan benda dalam pengumuman pendek.",
      blocks: [
        {
          key: "strategy",
          type: "text",
          title: "Cari kata kuncinya",
          paragraphs: ["Read the question first. Then look for the same idea in the notice."],
          translation: "Baca pertanyaannya dulu, lalu cari informasi itu di pengumuman.",
        },
        quiz("STOA-P1-U099-S02-QST-001", notice),
        quiz("STOA-P1-U099-S02-QST-002", notice),
      ],
    },
    {
      sessionKey: "STOA-P1-U099-S03",
      number: 3,
      title: "Listen: the robot race",
      focus: "Menyimak waktu dan tempat",
      minutes: 4,
      objective: "Kamu bisa menangkap waktu dan tempat dari pengumuman singkat.",
      blocks: [
        {
          key: "audio",
          type: "listening",
          title: "Dengarkan pengumuman",
          intro: "Putar suaranya, lalu dengarkan jam dan tempatnya. Kamu boleh memutarnya lagi.",
          script:
            "Hello, robots! The race is today. Meet next to the lake at two. The race starts at four. Please charge your battery first.",
        },
        quiz("STOA-P1-U099-S03-QST-001"),
        quiz("STOA-P1-U099-S03-QST-002"),
      ],
    },
    {
      sessionKey: "STOA-P1-U099-S04",
      number: 4,
      title: "Talk about a robot",
      focus: "Grammar dan berbicara",
      minutes: 6,
      objective: "Kamu bisa menceritakan kebiasaan seseorang dengan kalimat sederhana.",
      blocks: [
        quiz("STOA-P1-U099-S04-QST-001"),
        quiz("STOA-P1-U099-S04-QST-002"),
        {
          key: "speak",
          type: "speaking",
          title: "Coba ucapkan",
          prompt: "Tell a friend about Bipo. Say three things he does every day.",
          translation: "Ceritakan Bipo kepada temanmu. Sebutkan tiga hal yang dia lakukan setiap hari.",
          checklist: [
            "Aku menyebut tiga kegiatan",
            "Kata kerjaku memakai -s untuk Bipo",
            "Aku berbicara cukup jelas untuk didengar",
          ],
        },
      ],
    },
    {
      sessionKey: "STOA-P1-U099-S05",
      number: 5,
      title: "Write for a robot",
      focus: "Menulis paragraf pendek",
      minutes: 8,
      objective: "Kamu bisa menulis beberapa kalimat tentang kegiatan robot.",
      blocks: [
        {
          key: "write",
          type: "writing",
          title: "Tulis harinya Bipo",
          prompt: "Write about Bipo's day. Use words like first, then, and after that.",
          translation: "Tulis tentang hari Bipo. Pakai kata seperti first, then, dan after that.",
          minWords: 20,
          maxWords: 40,
          checklist: [
            "Ada minimal tiga kegiatan",
            "Urutannya mudah diikuti",
            "Kata kerja untuk Bipo memakai -s",
            "Setiap kalimat diakhiri titik",
          ],
        },
      ],
    },
  ],
};

/** Scores a sample answer on the server, so the key never reaches the browser. */
export function checkSampleAnswer(itemKey: unknown, response: unknown): AnswerResult {
  if (typeof itemKey !== "string" || !Object.hasOwn(sampleItems, itemKey)) {
    throw new Error("Unknown question");
  }
  if (typeof response !== "string" || response.trim() === "" || response.length > 200) {
    throw new Error("Invalid answer");
  }
  const item = sampleItems[itemKey];
  if (!item) throw new Error("Unknown question");

  const { key, question } = item;
  const correctAnswers =
    key.type === "choice"
      ? (question.options ?? []).filter(({ code }) => code === key.correctOption)
          .map(({ text }) => text)
      : [...key.acceptedAnswers];
  return {
    isCorrect: scoreResponse(key, response).isCorrect === true,
    correctAnswers,
    rationale: item.rationale,
    isMistake: findErrorPattern(item, response) !== null,
  };
}
