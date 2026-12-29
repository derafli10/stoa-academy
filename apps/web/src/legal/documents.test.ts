import { describe, expect, it } from "vitest";
import { readLegalDocument, renderLegalText } from "./documents";
import { policyVersion } from "./version";

const directory = "content/legal";

describe.each(["privacy", "terms"] as const)("the %s page", (name) => {
  const html = readLegalDocument(name, directory);

  it("shows the version that learners accept", () => {
    expect(html).toContain(`Versi ${policyVersion}`);
  });

  it("has one main heading and links that work outside the repository", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    const links = [...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toMatch(/^(https:\/\/|mailto:|\/privasi$|\/ketentuan$)/);
  });

  it("is marked as a draft while something is undecided", () => {
    expect(html.includes("<code>[")).toBe(html.includes("DRAF"));
  });
});

it("lets wide tables scroll with the keyboard", () => {
  const html = renderLegalText("| a | b |\n|---|---|\n| 1 | 2 |");
  expect(html).toMatch(/<div class="table-scroll" tabindex="0"[^>]*><table>[\s\S]*<\/table>\s*<\/div>/);
});

it("names every table after its own heading", () => {
  const table = "| a | b |\n|---|---|\n| 1 | 2 |";
  const names = (html: string) => [...html.matchAll(/aria-label="([^"]*)"/g)].map(([, name]) => name);
  expect(names(renderLegalText(`# X\n\n## 1. Zorp *baru*\n\n${table}\n\n## 2. Blip\n\n${table}`))).toEqual([
    "Tabel: 1. Zorp baru",
    "Tabel: 2. Blip",
  ]);
  const privacy = names(readLegalDocument("privacy", directory));
  expect(privacy.length).toBeGreaterThan(1);
  expect(new Set(privacy).size).toBe(privacy.length);
});
