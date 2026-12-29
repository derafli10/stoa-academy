import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";

const files = { privacy: "kebijakan-privasi.md", terms: "ketentuan-layanan.md" } as const;
export type LegalDocument = keyof typeof files;

/** Only for our own reviewed texts: the result is not made safe for text from learners. */
export function renderLegalText(markdown: string): string {
  let heading = "";
  return marked
    .parse(markdown, { async: false })
    .replaceAll(`href="${files.privacy}"`, 'href="/privasi"')
    .replaceAll(`href="${files.terms}"`, 'href="/ketentuan"')
    // Each table is a scrollable region, so it needs a name of its own: that of its heading.
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>|<table>/g, (html, title: string | undefined) => {
      if (title !== undefined) {
        heading = title.replace(/<[^>]*>/g, "");
        return html;
      }
      const name = heading === "" ? "Tabel" : `Tabel: ${heading}`;
      return `<div class="table-scroll" tabindex="0" role="region" aria-label="${name}"><table>`;
    })
    .replaceAll("</table>", "</table></div>");
}

// The build must not follow these paths, because they would pull in the whole repository.
const legalDirectory = () => join(/* turbopackIgnore: true */ process.cwd(), "../../content/legal");

/** Read while the site is built, so the server does not need these files later. */
export function readLegalDocument(name: LegalDocument, directory = legalDirectory()): string {
  const path = join(/* turbopackIgnore: true */ directory, files[name]);
  return renderLegalText(readFileSync(/* turbopackIgnore: true */ path, "utf8"));
}
