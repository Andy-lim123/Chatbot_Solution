import { ArrowUpRight } from 'lucide-react';
import type { Gang, GalleryView } from '../types/catalogue';
import { GangArtwork } from './Art';

export default function GangCard({ gang, view, onSelect }: { gang: Gang; view: GalleryView; onSelect: (gang: Gang) => void }) {
  return (
    <article className="gang-card">
      <button onClick={() => onSelect(gang)} aria-label={`View ${gang.name} details`}>
        <GangArtwork gang={gang} view={view} />
        <span className="gang-card__body">
          <span className={`rarity rarity--${gang.rarity.toLowerCase()}`}>{gang.rarity}</span>
          <ArrowUpRight className="gang-card__arrow" size={21} aria-hidden="true" />
          <strong>{gang.name}</strong>
          <span className="gang-card__detail">{view === 'wardrobe' ? `${gang.wardrobe.length} wardrobe looks` : gang.hideout}</span>
        </span>
      </button>
    </article>
  );
}
