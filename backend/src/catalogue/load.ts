import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const catalogueSchema = z.object({
  game: z.object({
    websiteName: z.string(),
    formerName: z.string(),
    tagline: z.string(),
    status: z.string(),
    robloxLink: z.string().nullable(),
    rosterConcept: z.string(),
    currencies: z.array(z.object({ key: z.string(), name: z.string(), note: z.string() })),
    starterGang: z.string(),
    guideSteps: z.array(z.string()),
  }),
  hideoutTiers: z.array(z.object({
    tier: z.number().int(),
    name: z.string(),
    activeNpcCapacity: z.number().int(),
  })),
  gangs: z.array(z.object({
    id: z.string(),
    name: z.string(),
    rarity: z.string(),
    viceLeader: z.string(),
    hideout: z.string(),
    wardrobe: z.array(z.string()),
  })),
  faq: z.array(z.object({ q: z.string(), a: z.string() })),
});

export type Catalogue = z.infer<typeof catalogueSchema>;

export const cataloguePath = fileURLToPath(
  new URL("../../../shared/catalogue.json", import.meta.url),
);

export async function loadCatalogue(path = cataloguePath): Promise<Catalogue> {
  const source = await readFile(path, "utf8");
  return catalogueSchema.parse(JSON.parse(source));
}
