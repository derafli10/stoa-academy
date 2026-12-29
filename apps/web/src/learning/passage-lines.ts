/** The lines of a text, such as a notice. A text without line breaks is one line. */
export function passageLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}
