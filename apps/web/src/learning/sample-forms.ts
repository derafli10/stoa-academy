import "server-only";
import {
  beWithVerb,
  choice,
  missingDo,
  missingS,
  wrongDo,
  type SampleItem,
} from "./sample-lessons";

/**
 * Two invented Unit Assessments about a robot. They are not Stoa course content and measure
 * nothing. Real items and keys must never be added here (ADR-0002).
 */
export type SampleForm = Readonly<{
  formKey: string;
  notice: string;
  /** There is no recording, so the Listening question cannot be scored. */
  script: string;
  items: readonly SampleItem[];
}>;

const formA = "ASM-P1-U099-UNIT-A";
const formB = "ASM-P1-U099-UNIT-B";
const writeVerb = (verb: string) => ({
  instruction: `Write the correct form of the verb: ${verb}.`,
  instructionTranslation: `Tulis bentuk yang benar dari kata kerja: ${verb}.`,
});

export const sampleForms: readonly SampleForm[] = [
  {
    formKey: formA,
    notice:
      "ROBOT PICNIC. Come to the hill on Sunday at eleven. Bring your own oil. There is no picnic when it rains.",
    script: "Good morning, robots. The lift is broken. Please use the ramp behind the shop.",
    items: [
      choice({
        key: `${formA}-LIS-001`,
        domain: "LIS",
        stem: "Where is the ramp?",
        options: ["Behind the shop", "In the lift", "On the hill"],
        correct: "a",
        rationale: "Pembicara berkata “the ramp behind the shop”.",
      }),
      choice({
        key: `${formA}-REA-001`,
        domain: "REA",
        stem: "When is the robot picnic?",
        options: ["On Friday", "On Saturday", "On Sunday"],
        correct: "c",
        rationale: "Pengumuman menulis “on Sunday at eleven”.",
      }),
      choice({
        key: `${formA}-REA-002`,
        domain: "REA",
        stem: "What should robots bring?",
        options: ["A blanket", "Oil", "An umbrella"],
        correct: "b",
        rationale: "Lihat kalimat “Bring your own oil”.",
      }),
      choice({
        key: `${formA}-GRA-001`,
        domain: "GRA",
        stem: "Bipo ___ his wheels on Monday.",
        options: ["wash", "washes", "is wash"],
        correct: "b",
        rationale: "Bipo sama dengan “he”, jadi wash menjadi washes.",
        errorMap: { a: missingS, c: beWithVerb },
      }),
      choice({
        key: `${formA}-GRA-002`,
        domain: "GRA",
        stem: "Bipo ___ wear shoes.",
        options: ["do not", "does not", "not"],
        correct: "b",
        rationale: "Untuk he, kalimat negatif memakai does not.",
        errorMap: { a: wrongDo, c: missingDo },
      }),
      {
        question: {
          itemKey: `${formA}-GRA-003`,
          ...writeVerb("paint"),
          stem: "The robot ___ a small picture every day.",
        },
        domain: "GRA",
        key: { type: "text", acceptedAnswers: ["paints"], maxPoints: 1 },
        errorMap: { paint: missingS, "is paint": beWithVerb },
        rationale: "The robot sama dengan “it”, jadi paint menjadi paints.",
      },
      choice({
        key: `${formA}-VOC-001`,
        domain: "VOC",
        stem: "Bipo has no power. He needs to ___ his battery.",
        options: ["charge", "paint", "fold"],
        correct: "a",
        rationale: "“Charge” berarti mengisi daya.",
      }),
      choice({
        key: `${formA}-VOC-002`,
        domain: "VOC",
        stem: "His old battery is empty, so he uses the ___ battery.",
        options: ["sleepy", "spare", "early"],
        correct: "b",
        rationale: "“Spare battery” berarti baterai cadangan.",
      }),
    ],
  },
  {
    formKey: formB,
    notice:
      "LOST ANTENNA. I lost my green antenna near the bakery on Tuesday. Please call Bopi. You get a free sticker.",
    script: "Hello, everyone. The robot film starts at seven in the big tent.",
    items: [
      choice({
        key: `${formB}-LIS-001`,
        domain: "LIS",
        stem: "What time does the film start?",
        options: ["At five", "At six", "At seven"],
        correct: "c",
        rationale: "Pembicara berkata “starts at seven”.",
      }),
      choice({
        key: `${formB}-REA-001`,
        domain: "REA",
        stem: "Where did Bopi lose the antenna?",
        options: ["Near the bakery", "At the lake", "In the tent"],
        correct: "a",
        rationale: "Pengumuman menulis “near the bakery”.",
      }),
      choice({
        key: `${formB}-REA-002`,
        domain: "REA",
        stem: "What do you get for your help?",
        options: ["A battery", "A sticker", "A cake"],
        correct: "b",
        rationale: "Lihat kalimat “You get a free sticker”.",
      }),
      choice({
        key: `${formB}-GRA-001`,
        domain: "GRA",
        stem: "Bopi ___ to the moon at night.",
        options: ["wave", "waves", "is wave"],
        correct: "b",
        rationale: "Bopi sama dengan “she”, jadi wave menjadi waves.",
        errorMap: { a: missingS, c: beWithVerb },
      }),
      choice({
        key: `${formB}-GRA-002`,
        domain: "GRA",
        stem: "The robot ___ like soup.",
        options: ["do not", "does not", "not"],
        correct: "b",
        rationale: "Untuk it, kalimat negatif memakai does not.",
        errorMap: { a: wrongDo, c: missingDo },
      }),
      {
        question: {
          itemKey: `${formB}-GRA-003`,
          ...writeVerb("jump"),
          stem: "Bopi ___ over the box every morning.",
        },
        domain: "GRA",
        key: { type: "text", acceptedAnswers: ["jumps"], maxPoints: 1 },
        errorMap: { jump: missingS, "is jump": beWithVerb },
        rationale: "Bopi sama dengan “she”, jadi jump menjadi jumps.",
      },
      choice({
        key: `${formB}-VOC-001`,
        domain: "VOC",
        stem: "Her wheels are noisy. She needs to ___ them.",
        options: ["oil", "read", "drink"],
        correct: "a",
        rationale: "“Oil” berarti memberi minyak.",
      }),
      choice({
        key: `${formB}-VOC-002`,
        domain: "VOC",
        stem: "Her battery is full. She can ___ the cable.",
        options: ["cook", "unplug", "sing"],
        correct: "b",
        rationale: "“Unplug” berarti mencabut kabel.",
      }),
    ],
  },
];
