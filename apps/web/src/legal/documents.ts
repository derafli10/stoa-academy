import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";

const files = { privacy: "kebijakan-privasi.md", terms: "ketentuan-layanan.md" } as const;
export type LegalDocument = keyof typeof files;

/** Only for our own reviewed texts: the result is not made safe for text from learners. */
export function renderLegalText(markdown: string): string {
  return marked
    .parse(markdown, { async: false })
    .replaceAll(`href="${files.privacy}"`, 'href="/privasi"')
    .replaceAll(`href="${files.terms}"`, 'href="/ketentuan"')
    .replaceAll(
      "<table>",
      '<div class="table-scroll" tabindex="0" role="region" aria-label="Tabel"><table>',
    )
    .replaceAll("</table>", "</table></div>");
}

// The build must not follow these paths, because they would pull in the whole repository.
const legalDirectory = () => join(/* turbopackIgnore: true */ process.cwd(), "../../content/legal");

/** Read while the site is built, so the server does not need these files later. */
export function readLegalDocument(name: LegalDocument, directory = legalDirectory()): string {
  const path = join(/* turbopackIgnore: true */ directory, files[name]);
  return renderLegalText(readFileSync(/* turbopackIgnore: true */ path, "utf8"));
}
