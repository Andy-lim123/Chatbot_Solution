import type { ExtractedSection } from "./types.js";

const TARGET_WORDS = 650;
const OVERLAP_WORDS = 100;

export function chunkSections(sections: ExtractedSection[]): ExtractedSection[] {
  const chunks: ExtractedSection[] = [];
  for (const section of sections) {
    const words = section.text.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      continue;
    }
    if (words.length <= TARGET_WORDS) {
      chunks.push({ ...section, text: words.join(" ") });
      continue;
    }
    const step = TARGET_WORDS - OVERLAP_WORDS;
    for (let start = 0; start < words.length; start += step) {
      const part = words.slice(start, start + TARGET_WORDS).join(" ");
      if (part) {
        chunks.push({ ...section, text: part });
      }
      if (start + TARGET_WORDS >= words.length) {
        break;
      }
    }
  }
  return chunks;
}
