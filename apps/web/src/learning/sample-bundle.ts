import type { Domain } from "@stoa/shared-types";
import type { SessionPayload } from "./lesson-data";
import { sampleForms } from "./sample-forms";
import { sampleItems, sampleReviewItems, sampleUnit, type SampleItem } from "./sample-lessons";

/** The sample lessons in the form that the database function publish_content accepts. */
const unitCode = "P1-U099";
const version = 1;
const rubricKey = "P1-WRI-SAMPLE";
const passageKey = "SAMPLE-ROBOT-NOTICE";

const sourceSkills: Record<Domain, string> = {
  GRA: "grammar",
  VOC: "reading",
  REA: "reading",
  LIS: "listening",
  WRI: "writing",
  SPK: "speaking",
};

const outcomes: readonly [Domain, string][] = [
  ["LIS", "Menangkap informasi eksplisit seperti nama, angka, waktu, tempat dan kebutuhan praktis dari ujaran pendek yang jelas dan familiar."],
  ["REA", "Mengidentifikasi topik dan mengambil detail eksplisit dari notice, pesan, deskripsi dan teks pendek yang familiar."],
  ["WRI", "Menulis kalimat akurat dan paragraf pendek yang saling terhubung tentang rutinitas, tempat, orang, pilihan atau pengalaman familiar."],
  ["GRA", "Menggunakan struktur dasar seperti be/have, present simple/continuous, there is/are, pronouns, articles dan quantifiers pada konteks familiar."],
  ["VOC", "Menggunakan kosakata topikal keseharian tentang daily life, home, leisure, travel, food, town, work, health, language dan technology."],
];

const patternLabels = {
  verb_form_missing_s: "Lupa -s setelah he, she, atau it",
  verb_form_extra_s: "Memakai -s padahal tidak perlu",
  do_does_agreement: "Tertukar antara do dan does",
  auxiliary_missing: "Lupa memakai do atau does",
  be_with_base_verb: "Mencampur am, is, atau are dengan kata kerja dasar",
};

const passages = [
  ...new Set(
    sampleUnit.sessions.flatMap(({ blocks }) =>
      blocks.flatMap((block) => (block.type === "quiz" && block.passage ? [block.passage] : [])),
    ),
  ),
];
const usesPassage = (itemKey: string) =>
  sampleUnit.sessions.some(({ blocks }) =>
    blocks.some(
      (block) => block.type === "quiz" && block.question.itemKey === itemKey && block.passage,
    ),
  );

type Stimulus = { stimulusKey: string; version: number } | null;

function toItem(
  item: SampleItem,
  kind: "session" | "assessment" | "review",
  stimulus: Stimulus = null,
) {
  const { question, key, domain, errorMap, rationale } = item;
  const { itemKey, ...prompt } = question;
  return {
    itemKey,
    version,
    kind,
    outcomeKey: `LO-P1-${domain}-01`,
    domain,
    sourceSkill: sourceSkills[domain],
    pattern: item.pattern ?? null,
    responseType: key.type as "choice" | "text" | "writing",
    prompt: prompt as Record<string, unknown>,
    maxPoints: key.maxPoints,
    feedbackKey: `${itemKey}-FEEDBACK`,
    stimulus,
    rubric: null as { rubricKey: string; version: number } | null,
    key: {
      answerKeyVersion: version,
      acceptedAnswers: key.type === "choice" ? [key.correctOption] : [...key.acceptedAnswers],
      rationale,
    } as object | null,
    errors: Object.entries(errorMap).map(([response, pattern]) => ({ response, ...pattern })),
  };
}

const writingKey = (sessionKey: string) => `${sessionKey}-WRT-001`;
const writingItems = sampleUnit.sessions.flatMap(({ sessionKey, blocks }) =>
  blocks.flatMap((block) =>
    block.type === "writing"
      ? [
          {
            itemKey: writingKey(sessionKey),
            version,
            kind: "session" as const,
            outcomeKey: "LO-P1-WRI-01",
            domain: "WRI" as const,
            sourceSkill: sourceSkills.WRI,
            pattern: null,
            responseType: "writing" as const,
            prompt: { stem: block.prompt, minWords: block.minWords, maxWords: block.maxWords },
            maxPoints: 0,
            feedbackKey: `${writingKey(sessionKey)}-FEEDBACK`,
            stimulus: null,
            rubric: { rubricKey, version },
            key: null,
            errors: [],
          },
        ]
      : [],
  ),
);

const noticeKey = (formKey: string) => `${formKey}-NOTICE`;
const audioKey = (formKey: string) => `${formKey}-AUDIO`;
const textStimulus = (stimulusKey: string, text: string) => ({
  stimulusKey,
  version,
  kind: "text",
  body: { text },
  assetPath: null,
  isScorable: true,
  transcript: null,
});
const formItems = sampleForms.flatMap(({ formKey, items }) =>
  items.map((item) => {
    const keys: Partial<Record<Domain, string>> = {
      REA: noticeKey(formKey),
      LIS: audioKey(formKey),
    };
    const stimulusKey = keys[item.domain];
    return toItem(item, "assessment", stimulusKey ? { stimulusKey, version } : null);
  }),
);

const reviewItems = sampleReviewItems.map((item) => toItem(item, "review"));
const patterns = new Map(
  sampleReviewItems.flatMap(({ pattern }) =>
    pattern ? [[`${pattern.conceptKey}/${pattern.errorCode}`, pattern] as const] : [],
  ),
);

export const sampleBundle = {
  outcomes: outcomes.map(([domain, description]) => ({
    outcomeKey: `LO-P1-${domain}-01`,
    version,
    phase: 1,
    domain,
    description,
  })),
  units: [
    { unitCode, version, phase: 1, title: sampleUnit.title, summary: sampleUnit.summary },
  ],
  paths: [
    {
      pathKey: "sample",
      version,
      route: "academic",
      title: "Materi contoh",
      units: [{ unitCode, order: 1, prerequisite: null }],
    },
  ],
  errorPatterns: [...patterns.values()].map(({ conceptKey, errorCode }) => ({
    conceptKey,
    errorCode,
    version,
    domain: "grammar",
    label: patternLabels[errorCode],
  })),
  rubrics: [
    { rubricKey, version, criteria: [{ code: "sample", label: "Contoh, tidak dipakai menilai" }] },
  ],
  stimuli: [
    ...passages.map((text) => textStimulus(passageKey, text)),
    ...sampleForms.flatMap(({ formKey, notice, script }) => [
      textStimulus(noticeKey(formKey), notice),
      {
        stimulusKey: audioKey(formKey),
        version,
        kind: "audio",
        body: {},
        assetPath: null,
        isScorable: false,
        transcript: script,
      },
    ]),
  ],
  items: [
    ...Object.values(sampleItems).map((item) =>
      toItem(
        item,
        "session",
        usesPassage(item.question.itemKey) ? { stimulusKey: passageKey, version } : null,
      ),
    ),
    ...writingItems,
    ...formItems,
    ...reviewItems,
  ],
  sessions: sampleUnit.sessions.map((session) => {
    const { sessionKey, title, focus, minutes, objective, blocks } = session;
    const payload: SessionPayload = {
      title,
      focus,
      minutes,
      objective,
      blocks: blocks.map((block) => {
        if (block.type === "quiz") {
          const { key, title: heading, question } = block;
          return { key, title: heading, type: "quiz", itemKey: question.itemKey };
        }
        if (block.type === "writing") {
          const { key, title: heading, translation, checklist } = block;
          return {
            key,
            title: heading,
            type: "writing",
            itemKey: writingKey(sessionKey),
            translation,
            checklist: [...checklist],
          };
        }
        return structuredClone(block) as SessionPayload["blocks"][number];
      }),
    };
    return {
      sessionKey,
      version,
      payload,
      items: blocks.flatMap((block) => {
        const itemKey =
          block.type === "quiz"
            ? block.question.itemKey
            : block.type === "writing"
              ? writingKey(sessionKey)
              : null;
        return itemKey ? [{ itemKey, version, blockKey: block.key, isRequired: true }] : [];
      }),
    };
  }),
  forms: sampleForms.map(({ formKey, items }) => ({
    formKey,
    version,
    formType: "unit",
    blueprintVersion: "sample-1",
    policyVersion: "sample-1",
    items: items.map(({ question }) => ({ itemKey: question.itemKey, version })),
  })),
};
