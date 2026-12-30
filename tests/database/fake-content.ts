/** Invented nonsense content. Never replace it with real Stoa items (ADR-0002). */
const concept = "grammar.tense.present_simple.affirmative";
const errorCode = "verb_form_missing_s";
const session = "STOA-P1-U001-S01";
const form = "ASM-P1-U001-UNIT-Z";

const choiceItem = (itemKey: string, kind: "session" | "assessment" | "review") => ({
  itemKey,
  version: 1,
  kind,
  outcomeKey: "LO-P1-GRA-01",
  domain: "GRA",
  sourceSkill: "grammar" as string | null,
  pattern: (kind === "review" ? { conceptKey: concept, errorCode } : null) as object | null,
  responseType: "choice",
  prompt: {
    instruction: "Fake instruction",
    instructionTranslation: "Instruksi palsu",
    stem: `Zorp ___ blip (${itemKey})`,
    options: [
      { code: "a", text: "flim" },
      { code: "b", text: "flims" },
      { code: "c", text: "flam" },
    ],
  } as Record<string, unknown>,
  maxPoints: 1,
  feedbackKey: "FAKE-FEEDBACK",
  stimulus: null as { stimulusKey: string; version: number } | null,
  rubric: null as { rubricKey: string; version: number } | null,
  key: { answerKeyVersion: 1, acceptedAnswers: ["b"], rationale: "SECRET-RATIONALE" } as object | null,
  errors: [{ response: "a", conceptKey: concept, errorCode }] as object[],
});

type FakeItem = ReturnType<typeof choiceItem>;

export function fakeBundle() {
  const reading: FakeItem = {
    ...choiceItem(`${session}-QST-002`, "session"),
    outcomeKey: "LO-P1-REA-01",
    domain: "REA",
    sourceSkill: "reading",
    stimulus: { stimulusKey: "FAKE-SESSION-TEXT", version: 1 },
    errors: [],
  };
  const writing: FakeItem = {
    ...choiceItem(`${session}-WRT-001`, "session"),
    outcomeKey: "LO-P1-WRI-01",
    domain: "WRI",
    sourceSkill: "writing",
    responseType: "writing",
    prompt: { stem: "Write about a zorp.", minWords: 5, maxWords: 10 },
    rubric: { rubricKey: "P1-WRI-FAKE", version: 1 },
    key: null,
    errors: [],
  };
  const listening: FakeItem = {
    ...choiceItem(`${form}-LIS-001`, "assessment"),
    outcomeKey: "LO-P1-LIS-01",
    domain: "LIS",
    sourceSkill: "listening",
    stimulus: { stimulusKey: "FAKE-FORM-AUDIO", version: 1 },
    errors: [],
  };

  return {
    outcomes: ["GRA", "REA", "WRI", "LIS"].map((domain) => ({
      outcomeKey: `LO-P1-${domain}-01`,
      version: 1,
      phase: 1,
      domain,
      description: `Fake outcome ${domain}`,
    })),
    units: [{ unitCode: "P1-U001", version: 1, phase: 1, title: "Fake unit", summary: "Zorp" }],
    paths: [
      {
        pathKey: "fake-academic",
        version: 1,
        route: "academic",
        title: "Fake path",
        units: [{ unitCode: "P1-U001", order: 1, prerequisite: null as string | null }],
      },
    ],
    errorPatterns: [
      { conceptKey: concept, errorCode, version: 1, domain: "grammar", label: "Fake pattern" },
    ],
    rubrics: [{ rubricKey: "P1-WRI-FAKE", version: 1, criteria: [{ code: "fake", label: "Fake" }] }],
    stimuli: [
      {
        stimulusKey: "FAKE-SESSION-TEXT",
        version: 1,
        kind: "text",
        body: { text: "Zorps blip on Blursday." } as object,
        assetPath: null as string | null,
        isScorable: true,
        transcript: null as string | null,
      },
      {
        stimulusKey: "FAKE-FORM-AUDIO",
        version: 1,
        kind: "audio",
        body: { title: "Fake audio" },
        assetPath: null,
        isScorable: false,
        transcript: "SECRET-TRANSCRIPT",
      },
    ],
    items: [
      choiceItem(`${session}-QST-001`, "session"),
      reading,
      writing,
      choiceItem(`${form}-GRA-001`, "assessment"),
      listening,
      choiceItem("REV-P1-U001-GRA-001", "review"),
      choiceItem("REV-P1-U001-GRA-002", "review"),
      choiceItem("REV-P1-U001-GRA-003", "review"),
    ],
    sessions: [
      {
        sessionKey: session,
        version: 1,
        payload: {
          title: "Fake session",
          focus: "Zorp",
          minutes: 20,
          blocks: [{ key: "quiz", type: "quiz" }],
        } as object,
        items: ["QST-001", "QST-002", "WRT-001"].map((suffix) => ({
          itemKey: `${session}-${suffix}`,
          version: 1,
          blockKey: "quiz",
          isRequired: true,
        })),
      },
    ],
    forms: [
      {
        formKey: form,
        version: 1,
        formType: "unit",
        blueprintVersion: "fake-1",
        policyVersion: "fake-1",
        items: [
          { itemKey: `${form}-GRA-001`, version: 1 },
          { itemKey: `${form}-LIS-001`, version: 1 },
        ],
      },
    ],
  };
}

export type FakeBundle = ReturnType<typeof fakeBundle>;

/** A complete fake unit: five sessions, Forms A and B, and a review pool. */
export function fakeUnit(): FakeBundle {
  const rename = <T>(value: T, letter: string): T =>
    JSON.parse(
      JSON.stringify(value)
        .replaceAll("UNIT-Z", `UNIT-${letter}`)
        .replaceAll("FAKE-FORM-AUDIO", `FAKE-FORM-AUDIO-${letter}`),
    ) as T;
  const base = fakeBundle();
  const isForm = ({ itemKey }: { itemKey: string }) => itemKey.startsWith("ASM");
  const isAudio = ({ kind }: { kind: string }) => kind === "audio";

  return {
    ...base,
    stimuli: [
      ...base.stimuli.filter((stimulus) => !isAudio(stimulus)),
      ...["A", "B"].flatMap((letter) => rename(base.stimuli.filter(isAudio), letter)),
    ],
    items: [
      ...base.items.filter((entry) => !isForm(entry)),
      ...["A", "B"].flatMap((letter) => rename(base.items.filter(isForm), letter)),
    ],
    sessions: [
      ...base.sessions,
      ...[2, 3, 4, 5].map((n) => ({
        sessionKey: `STOA-P1-U001-S0${n}`,
        version: 1,
        payload: { title: `Fake session ${n}`, focus: "Zorp", minutes: 20, blocks: [] },
        items: [],
      })),
    ],
    forms: ["A", "B"].flatMap((letter) => rename(base.forms, letter)),
  };
}

/** The same content after its audio was recorded, so Listening is scored. */
export const withRecordings = (bundle: FakeBundle): FakeBundle => ({
  ...bundle,
  stimuli: bundle.stimuli.map((stimulus) =>
    stimulus.kind === "audio"
      ? { ...stimulus, isScorable: true, assetPath: `${stimulus.stimulusKey}/v1.mp3` }
      : stimulus,
  ),
});
