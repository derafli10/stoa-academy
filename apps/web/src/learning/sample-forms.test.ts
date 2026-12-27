import { findErrorPattern, scoreResponse } from "@stoa/assessment-engine";
import { assessmentFormKeySchema, assessmentItemKeySchema } from "@stoa/shared-types";
import { describe, expect, it } from "vitest";
import { sampleForms } from "./sample-forms";
import { sampleItems, sampleReviewItems } from "./sample-lessons";

const items = sampleForms.flatMap((form) => form.items);
const stems = (list: readonly { question: { stem: string } }[]) =>
  list.map(({ question }) => question.stem);

describe("sample forms", () => {
  it("use valid keys in a unit code that no real unit uses", () => {
    for (const { formKey, items: own } of sampleForms) {
      expect(assessmentFormKeySchema.safeParse(formKey).success, formKey).toBe(true);
      expect(formKey).toContain("-U099-");
      for (const { question, domain } of own) {
        expect(assessmentItemKeySchema.safeParse(question.itemKey).success).toBe(true);
        expect(question.itemKey.startsWith(`${formKey}-${domain}-`)).toBe(true);
      }
    }
  });

  it("have the same plan but share no question with each other, a session or a review", () => {
    const [a, b] = sampleForms.map((form) => form.items.map(({ domain }) => domain));
    expect(a).toEqual(b);
    const all = stems([...items, ...Object.values(sampleItems), ...sampleReviewItems]);
    expect(new Set(all).size).toBe(all.length);
  });

  it.each(items.map((item) => [item.question.itemKey, item] as const))(
    "can be answered: %s",
    (_key, item) => {
      const { key, errorMap } = item;
      const answer = key.type === "choice" ? key.correctOption : (key.acceptedAnswers[0] ?? "");
      expect(scoreResponse(key, answer).isCorrect).toBe(true);
      for (const wrong of Object.keys(errorMap)) {
        expect(scoreResponse(key, wrong).isCorrect).toBe(false);
        expect(findErrorPattern(item, wrong)).not.toBeNull();
      }
    },
  );
});
