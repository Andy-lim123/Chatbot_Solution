import { Image as ImageIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Gang, GalleryView, HideoutTier } from '../types/catalogue';

const wardrobeSprite: Record<string, { column: number; row: number }> = {
  'bantay-kanto': { column: 0, row: 0 },
  'takbo-kalye': { column: 1, row: 0 },
  'sikad-iskinita': { column: 2, row: 0 },
  'hanay-bakal': { column: 3, row: 0 },
  'batang-bakal': { column: 0, row: 1 },
  'batang-sluggers': { column: 1, row: 1 },
  'kanto-breakers': { column: 2, row: 1 },
  'the-clowns': { column: 3, row: 1 },
  'asphalt-kings': { column: 0, row: 2 },
  'the-riot-crew': { column: 1, row: 2 },
  'gintong-kamao': { column: 2, row: 2 },
  'the-faceless': { column: 3, row: 2 },
};

const hideoutSprite: Record<string, number> = {
  'bantay-kanto': 0,
  'takbo-kalye': 1,
  'the-clowns': 2,
  'sikad-iskinita': 3,
};

export function ArtPlaceholder({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div className={`art-placeholder${compact ? ' art-placeholder--compact' : ''}`} role="img" aria-label={label}>
      <span className="art-placeholder__mark"><ImageIcon aria-hidden="true" size={compact ? 20 : 26} strokeWidth={1.4} /></span>
      <span>Concept art</span>
      <strong>Coming soon</strong>
    </div>
  );
}

export function GangArtwork({ gang, view }: { gang: Gang; view: GalleryView }) {
  if (view === 'wardrobe') {
    if (gang.id === 'pulang-dragon') {
      return (
        <div className="gang-art gang-art--pulang">
          <img src="/assets/art/wardrobe-concept-sheet.png" alt={`${gang.name} wardrobe concept, from the original Kurogane District design sheet`} loading="lazy" />
          <span className="art-tag">Wardrobe concept</span>
        </div>
      );
    }
    const sprite = wardrobeSprite[gang.id];
    if (sprite) {
      const style = {
        '--sprite-x': `${sprite.column * -100}%`,
        '--sprite-y': `${-40 - sprite.row * 99}%`,
      } as CSSProperties;
      return (
        <div className="gang-art" style={style}>
          <img src="/assets/art/wardrobe-concept-sheet.png" alt={`${gang.name} member and vice leader wardrobe concept`} loading="lazy" />
          <span className="art-tag">Wardrobe concept</span>
        </div>
      );
    }
  }

  const column = hideoutSprite[gang.id];
  if (view === 'hideout' && column !== undefined) {
    const style = { '--sprite-x': `${column * -100}%` } as CSSProperties;
    return (
      <div className="gang-art gang-art--hideout" style={style}>
        <img src="/assets/art/hideouts-concept-sheet.png" alt={`${gang.name} hideout concept, from the original Kurogane District design sheet`} loading="lazy" />
        <span className="art-tag">Hideout concept</span>
      </div>
    );
  }

  return <ArtPlaceholder label={`${gang.name} ${view} concept art coming soon`} compact />;
}

export function ConceptArt({ src, alt, caption, eager = false, className = '' }: { src: string; alt: string; caption: string; eager?: boolean; className?: string }) {
  return (
    <figure className={`concept-art ${className}`}>
      <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} />
      <figcaption><span>Owner concept art</span>{caption}</figcaption>
    </figure>
  );
}

export function TierArtwork({ tier }: { tier: HideoutTier }) {
  const floors = tier.tier;
  const windows = Array.from({ length: tier.activeNpcCapacity }, (_, index) => index);
  return (
    <svg className="tier-art" viewBox="0 0 480 280" role="img" aria-label={`${tier.name} progression visualization, concept only`}>
      <defs>
        <pattern id={`grid-${tier.tier}`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.5" opacity=".12" />
        </pattern>
      </defs>
      <rect width="480" height="280" fill={`url(#grid-${tier.tier})`} />
      <path d="M0 238L480 214V280H0Z" fill="#0e0e0d" />
      <path d="M0 245L480 221" stroke="#d7a947" strokeWidth="2" strokeDasharray="24 15" opacity=".55" />
      <path d="M57 228V131L128 103V220Z" fill="#24231f" stroke="#5d5749" />
      <path d="M48 132L112 94L140 106L69 145Z" fill="#38342b" />
      <rect x="78" y="164" width="29" height="57" fill="#151513" stroke="#73684f" />
      <path d="M143 220V86L342 62V211Z" fill="#2b2924" stroke="#6f6653" />
      <path d="M132 89L268 40L357 58L207 104Z" fill="#403a2f" />
      {Array.from({ length: floors }, (_, floor) => {
        const y = 94 + floor * 29;
        return <path key={floor} d={`M151 ${y + 46}L334 ${y + 24}`} stroke="#5d5648" strokeWidth="3" opacity=".8" />;
      })}
      {windows.map((window) => {
        const column = window % 5;
        const row = Math.floor(window / 5);
        return <path key={window} d={`M${163 + column * 33} ${106 + row * 52}l20-2v22l-20 2z`} fill="#d7a947" opacity={0.55 + (window % 3) * 0.15} />;
      })}
      <path d="M360 210V130L427 116V205Z" fill="#211f1c" stroke="#5d5749" />
      <path d="M350 134L397 103L438 113L387 143Z" fill="#373229" />
      <rect x="379" y="156" width="28" height="49" fill="#d7a947" opacity=".45" />
      <path d="M136 172L351 147L351 163L136 189Z" fill="#b78a36" />
      <text x="242" y="172" textAnchor="middle" fill="#15120c" fontSize="14" fontWeight="800" transform="rotate(-7 242 172)">TIER 0{tier.tier}</text>
      <path d="M25 220H453" stroke="#a69b83" opacity=".3" />
      <circle cx="32" cy="222" r="4" fill="#d7a947" /><circle cx="448" cy="222" r="4" fill="#d7a947" />
    </svg>
  );
}
