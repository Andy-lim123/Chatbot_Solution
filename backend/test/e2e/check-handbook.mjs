/**
 * Kalsada QA — verify the generated handbook PDF contains real, extractable
 * catalogue facts. Run: node backend/test/e2e/check-handbook.mjs
 */
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const pdfPath = fileURLToPath(new URL("../../seed/output/kalsada-handbook.pdf", import.meta.url));
const buffer = await readFile(pdfPath);
const doc = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;

let text = "";
for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  text += content.items.map((item) => item.str).join(" ") + "\n";
}

const checks = {
  pages: doc.numPages,
  has13Gangs: /13 gangs/.test(text),
  tierCapacities: [3, 5, 7, 9].map((cap) => /Tier \d[^\n]*\b(3|5|7|9)\b/.test(text)).every(Boolean),
  hasPulangDragon: /Pulang Dragon/.test(text),
  hasReleaseHonesty: /No release date has been confirmed/.test(text),
  hasRoster: /vice leader/.test(text) && /nine NPC members|9 NPC members/.test(text),
  extractableChars: text.length,
};
checks.tierCapacities = ["Tier 1", "Tier 2", "Tier 3", "Tier 4"].every((tier) => text.includes(tier))
  && [3, 5, 7, 9].every((cap) => new RegExp(`\\b${cap}\\b`).test(text));
const passed = Object.entries(checks).filter(([key, value]) => key !== "pages" && key !== "extractableChars").every(([, value]) => value);
console.log(JSON.stringify({ ...checks, passed, sample: text.slice(0, 400) }, null, 2));
