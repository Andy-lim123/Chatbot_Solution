import type { Citation } from "../knowledge/citations.js";
import type { Catalogue } from "./load.js";

export type DemoCitation = Citation & {
  sourceId: "catalogue";
  url: null;
  section: string;
  versionId: "shared/catalogue.json";
};

export interface DemoAnswer {
  answer: string;
  citations: DemoCitation[];
  needsHuman: boolean;
  notice: string;
}

const stopWords = new Set([
  "a", "an", "and", "are", "can", "do", "does", "for", "how", "i", "in", "is",
  "me", "my", "of", "the", "to", "what", "when", "you", "your",
]);

function words(value: string): Set<string> {
  return new Set(
    value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
      .filter((word) => word && !stopWords.has(word)),
  );
}

function citation(section: string): DemoCitation {
  return {
    sourceId: "catalogue",
    title: "Kalsada catalogue (local demo)",
    url: null,
    section,
    versionId: "shared/catalogue.json",
  };
}

export function answerFromCatalogue(question: string, catalogue: Catalogue): DemoAnswer {
  const normalized = question.toLowerCase();
  const questionWords = words(question);
  const prefix = "Demo answer (local catalogue lookup, not live AI): ";
  const notice = "AI_MODE=demo. This response is deterministic catalogue data, not Gemini or RAG.";

  const tierMatch = normalized.match(/tier\s*([1-4])/);
  if (tierMatch?.[1]) {
    const tier = catalogue.hideoutTiers.find((item) => item.tier === Number(tierMatch[1]));
    if (tier) {
      return {
        answer: `${prefix}${tier.name} allows ${tier.activeNpcCapacity} active NPCs. The vice leader counts toward this shared cap. Planned mechanics remain subject to owner confirmation.`,
        citations: [citation(`Hideout tier ${tier.tier}`)],
        needsHuman: false,
        notice,
      };
    }
  }

  const gang = catalogue.gangs.find((item) => normalized.includes(item.name.toLowerCase()))
    ?? (normalized.includes("clowns")
      ? catalogue.gangs.find((item) => item.id === "the-clowns")
      : undefined);
  if (gang) {
    return {
      answer: `${prefix}${gang.name} is ${gang.rarity}. Its vice leader is ${gang.viceLeader}, its signature hideout is ${gang.hideout}, and its three wardrobe looks are ${gang.wardrobe.join(", ")}.`,
      citations: [citation(`Gang: ${gang.name}`)],
      needsHuman: false,
      notice,
    };
  }

  if (/account|bug|refund|payment|security|human|agent/.test(normalized)) {
    const support = catalogue.faq.find((item) => item.q.includes("account problem"));
    return {
      answer: `${prefix}${support?.a ?? "Please request human support."}`,
      citations: [citation("FAQ: player support")],
      needsHuman: true,
      notice,
    };
  }

  if (/cash|summon|ticket|drop odds|cost/.test(normalized)) {
    return {
      answer: `${prefix}${catalogue.game.currencies.map((item) => `${item.name}: ${item.note}`).join(" ")}`,
      citations: [citation("Currencies")],
      needsHuman: false,
      notice,
    };
  }

  if (/capacity|deploy|hideout|members|roster/.test(normalized)) {
    const tiers = catalogue.hideoutTiers
      .map((tier) => `Tier ${tier.tier}: ${tier.activeNpcCapacity}`)
      .join("; ");
    return {
      answer: `${prefix}Active NPC capacities are ${tiers}. ${catalogue.game.rosterConcept}`,
      citations: [citation("Hideout tiers and crew roster")],
      needsHuman: false,
      notice,
    };
  }

  if (/start|guide|begin/.test(normalized)) {
    return {
      answer: `${prefix}${catalogue.game.guideSteps.join(" ")}`,
      citations: [citation("Game guide")],
      needsHuman: false,
      notice,
    };
  }

  let bestFaq: { answer: string; question: string; score: number } | undefined;
  for (const item of catalogue.faq) {
    const faqWords = words(item.q);
    const score = [...questionWords].filter((word) => faqWords.has(word)).length;
    if (score > 0 && (!bestFaq || score > bestFaq.score)) {
      bestFaq = { answer: item.a, question: item.q, score };
    }
  }
  if (bestFaq) {
    return {
      answer: `${prefix}${bestFaq.answer}`,
      citations: [citation(`FAQ: ${bestFaq.question}`)],
      needsHuman: false,
      notice,
    };
  }

  return {
    answer: `${prefix}I could not find that topic in the local catalogue. No live AI answer was generated; please ask about gangs, hideouts, currencies or the game guide, or create a support ticket.`,
    citations: [],
    needsHuman: true,
    notice,
  };
}
