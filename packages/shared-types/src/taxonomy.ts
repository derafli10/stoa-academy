import { z } from "zod";

/** Domain codes used in learning outcomes and item keys. */
export const DOMAINS = ["LIS", "REA", "WRI", "SPK", "GRA", "VOC"] as const;
export const domainSchema = z.enum(DOMAINS);
export type Domain = z.infer<typeof domainSchema>;

/** Error taxonomy for P1-U001. See ADR-0004. */
export const conceptKeySchema = z.enum([
  "grammar.tense.present_simple.affirmative",
  "grammar.tense.present_simple.negative",
  "grammar.tense.present_simple.question",
]);
export const errorCodeSchema = z.enum([
  "verb_form_missing_s",
  "verb_form_extra_s",
  "do_does_agreement",
  "auxiliary_missing",
  "be_with_base_verb",
]);
export const errorPatternSchema = z.object({
  conceptKey: conceptKeySchema,
  errorCode: errorCodeSchema,
});
export type ErrorPattern = Readonly<z.infer<typeof errorPatternSchema>>;
