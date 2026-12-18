export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'] as const;

export type Rarity = (typeof RARITIES)[number];
export type GalleryView = 'wardrobe' | 'hideout';

export interface Currency {
  key: string;
  name: string;
  note: string;
}

export interface GameInfo {
  websiteName: string;
  formerName: string;
  tagline: string;
  status: 'in-development';
  robloxLink: string | null;
  rosterConcept: string;
  currencies: Currency[];
  starterGang: string;
  guideSteps: string[];
}

export interface HideoutTier {
  tier: number;
  name: string;
  activeNpcCapacity: number;
}

export interface Gang {
  id: string;
  name: string;
  rarity: Rarity;
  viceLeader: string;
  hideout: string;
  wardrobe: [string, string, string];
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface Catalogue {
  game: GameInfo;
  hideoutTiers: HideoutTier[];
  gangs: Gang[];
  faq: FaqItem[];
}
