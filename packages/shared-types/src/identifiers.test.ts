import { describe, expect, it } from "vitest";
import {
  assessmentFormKeySchema,
  assessmentItemKeySchema,
  contentKeySchema,
  outcomeKeySchema,
  reviewItemKeySchema,
  rubricKeySchema,
} from "./index";

const cases = [
  {
    name: "content key",
    schema: contentKeySchema,
    valid: ["STOA-P1-U001-S01-QST-002", "STOA-P4-U078-S05-L1-001"],
    invalid: [
      "P1U001S01Q002",
      "STOA-P5-U001-S01-QST-001",
      "STOA-P1-U1-S01-QST-001",
      "STOA-P1-U001-S01-WRI-001",
      "STOA-P1-U001-S01-QST-002-v1.0",
      "STOA-P1-U000-S01-QST-001",
    ],
  },
  {
    name: "assessment form key",
    schema: assessmentFormKeySchema,
    valid: ["ASM-P1-U001-UNIT-A"],
    invalid: ["ASM-P1-U001-UNIT-A-v1.0", "ASM-P1-U001-UNIT-a"],
  },
  {
    name: "assessment item key",
    schema: assessmentItemKeySchema,
    valid: ["ASM-P1-U001-UNIT-A-GRA-001"],
    invalid: ["ASM-P1-U001-UNIT-A-QST-001", "ASM-P1-U001-UNIT-A"],
  },
  {
    name: "review item key",
    schema: reviewItemKeySchema,
    valid: ["REV-P1-U001-GRA-001"],
    invalid: ["REV-P1-U001-S01-GRA-001", "REV-P1-U001-GRA-000"],
  },
  {
    name: "rubric key",
    schema: rubricKeySchema,
    valid: ["P1-WRI-ROUTINE"],
    invalid: ["P1-WRITING-ROUTINE", "P1-WRI-ROUTINE-v1.0"],
  },
  {
    name: "outcome key",
    schema: outcomeKeySchema,
    valid: ["LO-P1-GRA-01", "LO-P4-VOC-02"],
    invalid: ["LO-P1-GRA-03", "LO-P0-GRA-01"],
  },
];

describe.each(cases)("$name", ({ schema, valid, invalid }) => {
  it.each(valid)("accepts %s", (key) => {
    expect(schema.safeParse(key).success).toBe(true);
  });

  it.each(invalid)("rejects %s", (key) => {
    expect(schema.safeParse(key).success).toBe(false);
  });
});
