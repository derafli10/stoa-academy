export const maxTextLength = 4000;
const minWords = 20;

export type TextProblem = "empty" | "short" | "long" | "language" | "contact";

/** Frequent words, enough to tell English from Indonesian. Learners' spelling mistakes are fine. */
const english = new Set(
  ("a an the and but or because then after before first next finally every day at in on to of for with from by " +
    "i you he she it we they my your his her its our their me him us them is are am was were be do does did not " +
    "have has had go goes get gets this that there when so very usually always sometimes").split(" "),
);
const minEnglishShare = 0.2;

const webOrEmail = /https?:\/\/|\bwww\.|\S+@\S+\.\S+/i;
const clockTime = /\b\d{1,2}[.:]\d{2}\b/g;
/** Nine digits or more. Years and times are shorter. */
const phoneNumber = /(?:\d[\s().-]?){9,}/;

export const hasLink = (text: string) => webOrEmail.test(text);

/** Why a text is not sent. The check runs before a request is counted. */
export function findTextProblem(text: string): TextProblem | null {
  const words = text.toLowerCase().match(/[\p{L}\d'’]+/gu) ?? [];
  if (words.length === 0) return "empty";
  if (text.length > maxTextLength) return "long";
  if (words.length < minWords) return "short";
  if (hasLink(text) || phoneNumber.test(text.replace(clockTime, " "))) return "contact";
  const share = words.filter((word) => english.has(word)).length / words.length;
  return share < minEnglishShare ? "language" : null;
}
