import rawCatalogue from '../../../shared/catalogue.json';
import type { Catalogue } from '../types/catalogue';

export const catalogue = rawCatalogue as Catalogue;
export const { game, gangs, hideoutTiers, faq } = catalogue;

export const wardrobeLookCount = gangs.reduce((total, gang) => total + gang.wardrobe.length, 0);
