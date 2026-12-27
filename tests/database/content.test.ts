import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import scoringCases from "../../packages/assessment-engine/test-cases/scoring.json";
import { fakeBundle, type FakeBundle } from "./fake-content";
import { createTestDatabase, queryAs, type Caller, type TestDatabase } from "./test-database";

const server: Caller = { role: "service_role" };
const learner: Caller = {
  role: "authenticated",
  userId: "00000000-0000-4000-8000-00000000000b",
};

let database: TestDatabase;
let bundle: FakeBundle;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
beforeEach(async () => {
  bundle = fakeBundle();
  await database.exec("begin");
});
afterEach(() => database.exec("rollback"));

const publish = (content: object = bundle) =>
  queryAs(database, server, "select public.publish_content($1)", [content]);
const rows = async (sql: string) => (await database.query(sql)).rows;
const find = <T extends object>(list: T[], key: string) => {
  const found = list.find((entry) => Object.values(entry).includes(key));
  if (!found) throw new Error(`No fake entry ${key}`);
  return found;
};
const item = (key: string) => find(bundle.items, key);
const quiz = "STOA-P1-U001-S01-QST-001";

describe("publishing", () => {
  it("publishes a complete bundle and records it", async () => {
    await publish();
    expect(await rows("select status, count(*)::int from public.item_versions group by 1")).toEqual([
      { status: "published", count: 8 },
    ]);
    expect(await rows("select action from private.audit_log")).toEqual([
      { action: "content.published" },
    ]);
  });

  it("changes nothing when the same bundle is published again", async () => {
    await publish();
    await publish();
    expect(await rows("select count(*)::int from public.item_versions")).toEqual([{ count: 8 }]);
    expect(await rows("select count(*)::int from private.audit_log")).toEqual([{ count: 1 }]);
  });

  it("saves nothing when one part of the bundle is invalid", async () => {
    item("REV-P1-U001-GRA-003").outcomeKey = "LO-P1-GRA-02";
    await expect(publish()).rejects.toThrow("unknown outcome: LO-P1-GRA-02");
    expect(await rows("select count(*)::int from public.units")).toEqual([{ count: 0 }]);
  });

  it("rejects a misspelled section instead of ignoring it", async () => {
    await expect(publish({ itmes: [] })).rejects.toThrow("unknown section: itmes");
  });

  it.each(["anon", "authenticated"] as const)("RLS-10: refuses %s", async (role) => {
    await expect(
      queryAs(database, { ...learner, role }, "select public.publish_content($1)", [bundle]),
    ).rejects.toThrow("permission denied for function publish_content");
  });

  it("does not publish General Training content in the MVP", async () => {
    find(bundle.paths, "fake-academic").route = "gt";
    await expect(publish()).rejects.toThrow("only the academic route can be published");
  });
});

describe("CNT-01: published content is fixed", () => {
  beforeEach(() => publish());

  it("rejects different content under a published version", async () => {
    item(quiz).key = { answerKeyVersion: 1, acceptedAnswers: ["c"], rationale: "x" };
    await expect(publish()).rejects.toThrow(
      `item ${quiz} version 1 is already published with different content`,
    );
  });

  it("rejects a version lower than the current one", async () => {
    item(quiz).version = 0;
    await expect(publish()).rejects.toThrow("must be greater than 1");
  });

  it.each([
    "update public.item_versions set prompt = '{}'",
    "update public.item_versions set status = 'draft'",
    "update public.session_versions set payload = '{}'",
    "update public.stimulus_versions set body = '{}'",
    "update public.assessment_forms set policy_version = 'other'",
    "update public.rubrics set criteria = '[]'",
    "update public.items set domain = 'VOC'",
    "update private.item_keys set accepted_answers = array['c']",
    "update private.item_error_map set response_value = 'c'",
    "update private.stimulus_transcripts set transcript = 'other'",
    "update public.assessment_form_items set position = position + 10",
    "update public.session_version_items set is_required = false",
    "delete from private.item_keys",
    "delete from public.session_version_items",
    "delete from public.item_versions",
  ])("refuses: %s", async (sql) => {
    await expect(database.query(sql)).rejects.toThrow("published content cannot be");
  });
});

describe("CNT-02: incomplete content is refused", () => {
  it.each([
    ["an answer key", () => (item(quiz).key = null), "answer key is required"],
    [
      "a rationale",
      () => (item(quiz).key = { answerKeyVersion: 1, acceptedAnswers: ["b"] }),
      "rationale",
    ],
    [
      "an accepted answer",
      () => (item(quiz).key = { answerKeyVersion: 1, acceptedAnswers: [], rationale: "x" }),
      "exactly one correct option",
    ],
    ["an outcome", () => (item(quiz).outcomeKey = ""), "unknown outcome"],
    ["a version", () => (item(quiz).version = null as never), "version is required"],
    [
      "a rubric for writing",
      () => (item("STOA-P1-U001-S01-WRT-001").rubric = null),
      "writing items need a rubric",
    ],
    [
      "a transcript for audio",
      () => (find(bundle.stimuli, "FAKE-FORM-AUDIO").transcript = null),
      "audio needs a transcript",
    ],
    [
      "a recording for scorable audio",
      () => (find(bundle.stimuli, "FAKE-FORM-AUDIO").isScorable = true),
      "stimulus_versions_scorable_audio_check",
    ],
  ])("without %s", async (_name, change, message) => {
    change();
    await expect(publish()).rejects.toThrow(message);
  });
});

it("refuses an answer key on a writing item", async () => {
  item("STOA-P1-U001-S01-WRT-001").key = item(quiz).key;
  await expect(publish()).rejects.toThrow("writing items cannot have an answer key");
});

describe("answer keys and error mapping", () => {
  const key = (acceptedAnswers: string[]) => ({
    answerKeyVersion: 1,
    acceptedAnswers,
    rationale: "x",
  });
  const error = (response: string) => ({
    response,
    conceptKey: "grammar.tense.present_simple.affirmative",
    errorCode: "verb_form_missing_s",
  });

  it("requires the correct option to exist", async () => {
    item(quiz).key = key(["d"]);
    await expect(publish()).rejects.toThrow("correct option d is not in the prompt");
  });

  it("requires unique option codes", async () => {
    item(quiz).prompt.options = [
      { code: "b", text: "x" },
      { code: "b", text: "y" },
    ];
    await expect(publish()).rejects.toThrow("option codes must be unique");
  });

  it.each(["b", "d"])("does not map the option %s to an error", async (response) => {
    item(quiz).errors = [error(response)];
    await expect(publish()).rejects.toThrow("must be a wrong option");
  });

  it("does not map an accepted typed answer to an error", async () => {
    Object.assign(item(quiz), {
      responseType: "text",
      prompt: { stem: "Zorp ___" },
      key: key(["Does  Not"]),
      errors: [error("does not")],
    });
    await expect(publish()).rejects.toThrow("is an accepted answer");
  });

  it("stores typed errors in the form used for lookup", async () => {
    Object.assign(item(quiz), {
      responseType: "text",
      prompt: { stem: "Zorp ___" },
      key: key(["flims"]),
      errors: [error("  FLIM ")],
    });
    await publish();
    expect(
      await rows(`
        select m.response_value from private.item_error_map m
        join public.item_versions v on v.id = m.item_version_id
        where v.response_type = 'text'`),
    ).toEqual([{ response_value: "flim" }]);
  });

  it("allows error mapping for Grammar only", async () => {
    item("STOA-P1-U001-S01-QST-002").errors = [error("a")];
    await expect(publish()).rejects.toThrow("only Grammar items can map errors");
  });

  it.each(scoringCases.filter(({ key: { type }, response }) => type === "text" && response?.trim()))(
    "compares typed answers like the TypeScript engine: $name",
    async ({ key: answerKey, response, expected }) => {
      const { rows: result } = await database.query(
        `select private.normalise_text($1) = any (
           select private.normalise_text(a) from unnest($2::text[]) a) as correct`,
        [response, answerKey.acceptedAnswers],
      );
      expect(result).toEqual([{ correct: expected.isCorrect }]);
    },
  );
});

describe("CNT-03: answers stay out of learner-readable fields", () => {
  it.each([
    ["prompt", () => (item(quiz).prompt.correctOption = "b"), "prompt field not allowed"],
    [
      "prompt option",
      () => (item(quiz).prompt.options = [{ code: "a", text: "x", correct: true }, { code: "b", text: "y" }]),
      "options may only contain code and text",
    ],
    [
      "nested session payload",
      () =>
        (find(bundle.sessions, "STOA-P1-U001-S01").payload = {
          blocks: [{ quiz: [{ accepted_answers: ["b"] }] }],
        }),
      "contains a protected field: accepted_answers",
    ],
    [
      "stimulus body",
      () => (find(bundle.stimuli, "FAKE-SESSION-TEXT").body = { meta: { Transcript: "x" } }),
      "contains a protected field: Transcript",
    ],
  ])("rejects a key hidden in the %s", async (_name, change, message) => {
    change();
    await expect(publish()).rejects.toThrow(message);
  });

  it("exposes no secret through any table a learner can read", async () => {
    await publish();
    const tables = await rows(`
      select c.oid::regclass::text as name
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
        and has_table_privilege('authenticated', c.oid, 'select')`);
    expect(tables.length).toBeGreaterThan(8);
    for (const { name } of tables as { name: string }[]) {
      const content = await queryAs(database, learner, `select t::text from ${name} t`);
      expect(JSON.stringify(content)).not.toContain("SECRET");
    }
  });
});

describe("CNT-04: new versions", () => {
  it("retire the old version and keep its key", async () => {
    await publish();
    item(quiz).version = 2;
    item(quiz).key = { answerKeyVersion: 2, acceptedAnswers: ["c"], rationale: "x" };
    const lesson = find(bundle.sessions, "STOA-P1-U001-S01");
    lesson.version = 2;
    find(lesson.items, quiz).version = 2;
    await publish();
    expect(
      await rows(`
        select v.version, v.status, k.accepted_answers
        from public.item_versions v
        join public.items i on i.id = v.item_id
        join private.item_keys k on k.item_version_id = v.id
        where i.item_key = '${quiz}' order by 1`),
    ).toEqual([
      { version: 1, status: "retired", accepted_answers: ["b"] },
      { version: 2, status: "published", accepted_answers: ["c"] },
    ]);
    expect(await rows("select version, status from public.session_versions order by 1")).toEqual([
      { version: 1, status: "retired" },
      { version: 2, status: "published" },
    ]);
  });

  it("must update the session that uses the item", async () => {
    await publish();
    item(quiz).version = 2;
    await expect(publish()).rejects.toThrow(
      "session STOA-P1-U001-S01 uses an item version that is not published",
    );
  });

  it("must update the form that uses the item", async () => {
    await publish();
    item("ASM-P1-U001-UNIT-Z-GRA-001").version = 2;
    await expect(publish()).rejects.toThrow(
      "form ASM-P1-U001-UNIT-Z uses an item version that is not published",
    );
  });

  it("must update the items that use a replaced stimulus", async () => {
    await publish();
    find(bundle.stimuli, "FAKE-SESSION-TEXT").version = 2;
    await expect(publish()).rejects.toThrow("uses a stimulus or rubric that is not published");
  });

  it("must update the items that use a replaced rubric", async () => {
    await publish();
    find(bundle.rubrics, "P1-WRI-FAKE").version = 2;
    await expect(publish()).rejects.toThrow("uses a stimulus or rubric that is not published");
  });

  it("hide the retired version from learners", async () => {
    await publish();
    item(quiz).version = 2;
    const lesson = find(bundle.sessions, "STOA-P1-U001-S01");
    lesson.version = 2;
    find(lesson.items, quiz).version = 2;
    await publish();
    const sql = (table: string) => `select version from public.${table} where version = 1`;
    expect(await queryAs(database, learner, sql("item_versions"))).toHaveLength(2);
    expect(await queryAs(database, learner, sql("session_versions"))).toHaveLength(0);
  });

  it("cannot change what an item measures", async () => {
    await publish();
    Object.assign(item("REV-P1-U001-GRA-001"), { version: 2, sourceSkill: "writing" });
    await expect(publish()).rejects.toThrow("identity of item REV-P1-U001-GRA-001 cannot change");
  });
});

describe("CNT-05: identifiers", () => {
  it.each([
    ["legacy format", "P1U001S01Q001"],
    ["wrong kind", "REV-P1-U001-GRA-009"],
    ["unlisted type code", "STOA-P1-U001-S01-WRI-001"],
    ["zero sequence", "STOA-P1-U001-S01-QST-000"],
  ])("rejects a session item with a %s", async (_name, itemKey) => {
    item(quiz).itemKey = itemKey;
    await expect(publish()).rejects.toThrow("items_item_key_check");
  });

  it("rejects an item whose key names another domain", async () => {
    Object.assign(item("ASM-P1-U001-UNIT-Z-GRA-001"), { itemKey: "ASM-P1-U001-UNIT-Z-VOC-001" });
    await expect(publish()).rejects.toThrow("items_key_domain_check");
  });

  it("rejects an outcome from another domain", async () => {
    item(quiz).outcomeKey = "LO-P1-REA-01";
    await expect(publish()).rejects.toThrow("outcome does not match");
  });

  it("rejects an item for an unknown unit", async () => {
    item("REV-P1-U001-GRA-001").itemKey = "REV-P1-U002-GRA-001";
    await expect(publish()).rejects.toThrow("unknown unit: P1-U002");
  });
});

describe("CNT-06: items stay in their own pool", () => {
  it("keeps session and review items out of forms", async () => {
    find(bundle.forms, "ASM-P1-U001-UNIT-Z").items = [{ itemKey: quiz, version: 1 }];
    await expect(publish()).rejects.toThrow("does not belong to form");
  });

  it("keeps assessment items out of sessions", async () => {
    find(find(bundle.sessions, "STOA-P1-U001-S01").items, quiz).itemKey =
      "ASM-P1-U001-UNIT-Z-GRA-001";
    await expect(publish()).rejects.toThrow("does not belong to session");
  });

  it("requires a pattern on review items", async () => {
    item("REV-P1-U001-GRA-001").pattern = null;
    await expect(publish()).rejects.toThrow("items_review_pattern_check");
  });

  it("does not share a text between a session and a form", async () => {
    item("ASM-P1-U001-UNIT-Z-LIS-001").stimulus = { stimulusKey: "FAKE-SESSION-TEXT", version: 1 };
    await expect(publish()).rejects.toThrow("shared between session and hidden items");
  });
});

it("CNT-07: requires three review items for every mapped error", async () => {
  bundle.items = bundle.items.filter(({ itemKey }) => itemKey !== "REV-P1-U001-GRA-003");
  await expect(publish()).rejects.toThrow(
    "needs at least 3 published review items: grammar.tense.present_simple.affirmative/verb_form_missing_s",
  );
});

it("CNT-07: does not count retired versions as extra review items", async () => {
  const mapped = item(quiz).errors;
  for (const entry of bundle.items) entry.errors = [];
  bundle.items = bundle.items.filter(({ itemKey }) => itemKey !== "REV-P1-U001-GRA-003");
  await publish();

  item("REV-P1-U001-GRA-001").version = 2;
  Object.assign(item(quiz), { version: 2, errors: mapped });
  const lesson = find(bundle.sessions, "STOA-P1-U001-S01");
  lesson.version = 2;
  find(lesson.items, quiz).version = 2;
  await expect(publish()).rejects.toThrow("needs at least 3 published review items");
});

describe("what a learner can read", () => {
  beforeEach(() => publish());
  const read = (sql: string) => queryAs(database, learner, sql);

  it("reads the published path, unit and session", async () => {
    expect(
      await read(`
        select p.path_key, u.unit_code, pu.path_order, s.session_key, v.version
        from public.learning_paths p
        join public.learning_path_units pu on pu.path_id = p.id
        join public.units u on u.id = pu.unit_id
        join public.sessions s on s.unit_id = u.id
        join public.session_versions v on v.session_id = s.id`),
    ).toEqual([
      {
        path_key: "fake-academic",
        unit_code: "P1-U001",
        path_order: 1,
        session_key: "STOA-P1-U001-S01",
        version: 1,
      },
    ]);
  });

  it("RLS-08: sees session items only", async () => {
    const keys = await read(`
      select i.item_key from public.items i
      join public.item_versions v on v.item_id = i.id
      join public.session_version_items s on s.item_version_id = v.id order by 1`);
    expect(keys).toEqual([
      { item_key: "STOA-P1-U001-S01-QST-001" },
      { item_key: "STOA-P1-U001-S01-QST-002" },
      { item_key: "STOA-P1-U001-S01-WRT-001" },
    ]);
    expect(await read("select count(*)::int from public.items")).toEqual([{ count: 3 }]);
    expect(await read("select count(*)::int from public.item_versions")).toEqual([{ count: 3 }]);
  });

  it("RLS-08: sees only the text of session items", async () => {
    expect(await read("select stimulus_key from public.stimulus_versions")).toEqual([
      { stimulus_key: "FAKE-SESSION-TEXT" },
    ]);
  });

  it("RLS-08: cannot list the questions of a form", async () => {
    expect(await read("select form_key from public.assessment_forms")).toHaveLength(1);
    await expect(read("select * from public.assessment_form_items")).rejects.toThrow(
      "permission denied for table assessment_form_items",
    );
  });

  it("RLS-04: cannot change content", async () => {
    await expect(read("delete from public.units")).rejects.toThrow("permission denied");
  });

  it.each(["draft", "review", "approved"])("RLS-09: does not see %s content", async (status) => {
    await database.exec(`
      insert into public.units (unit_code, phase, title, summary, status)
      values ('P1-U099', 1, 'Hidden', 'Hidden', '${status}');
      insert into public.sessions (unit_id, session_no, session_key)
      select id, 1, 'STOA-P1-U099-S01' from public.units where unit_code = 'P1-U099';
      insert into public.session_versions (session_id, version, status, payload)
      select id, 1, '${status}', '{}' from public.sessions where session_key = 'STOA-P1-U099-S01';
      insert into public.learning_outcomes (outcome_key, phase, domain, description, version, status)
      values ('LO-P1-VOC-01', 1, 'VOC', 'Hidden', 1, '${status}');`);
    expect(await read("select unit_code from public.units")).toEqual([{ unit_code: "P1-U001" }]);
    expect(await read("select id from public.sessions")).toHaveLength(1);
    expect(await read("select id from public.session_versions")).toHaveLength(1);
    expect(await read("select id from public.learning_outcomes")).toHaveLength(4);
  });
});
