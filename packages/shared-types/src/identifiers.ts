import { z } from "zod";
import { DOMAINS } from "./taxonomy";

/** Identifier formats from ADR-0005. Versions are never part of an identifier. */
const CONTENT_TYPES = [
  "OBJ", "TXT", "VOC", "GRA", "QST", "FDB", "AUD", "SPK", "WRT", "L1", "REF", "MIE",
];

const unit = "P[1-4]-U(?!000)\\d{3}";
const session = "S(?!00)\\d{2}";
const sequence = "(?!000)\\d{3}";
const domain = `(?:${DOMAINS.join("|")})`;
const form = `ASM-${unit}-UNIT-[A-Z]`;

const key = (pattern: string) => z.string().regex(new RegExp(`^${pattern}$`));

export const contentKeySchema = key(
  `STOA-${unit}-${session}-(?:${CONTENT_TYPES.join("|")})-${sequence}`,
);
export const assessmentFormKeySchema = key(form);
export const assessmentItemKeySchema = key(`${form}-${domain}-${sequence}`);
export const reviewItemKeySchema = key(`REV-${unit}-${domain}-${sequence}`);
export const rubricKeySchema = key(`P[1-4]-${domain}-[A-Z]+`);
export const outcomeKeySchema = key(`LO-P[1-4]-${domain}-0[12]`);
