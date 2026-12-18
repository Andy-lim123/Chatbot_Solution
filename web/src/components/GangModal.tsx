import { useEffect, useId, useRef, useState } from 'react';
import { X, UserRound, Warehouse, Shirt } from 'lucide-react';
import type { Gang, GalleryView } from '../types/catalogue';
import { GangArtwork } from './Art';

export default function GangModal({ gang, initialView, onClose }: { gang: Gang; initialView: GalleryView; onClose: () => void }) {
  const [view, setView] = useState<GalleryView>(initialView);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      previousFocus?.focus();
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="gang-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={panelRef}>
        <button ref={closeRef} className="icon-button gang-modal__close" onClick={onClose} aria-label="Close gang details"><X aria-hidden="true" /></button>
        <div className="gang-modal__art"><GangArtwork gang={gang} view={view} /><p>Original design exploration for Kurogane District, now Kalsada. Not released gameplay.</p></div>
        <div className="gang-modal__content">
          <span className={`rarity rarity--${gang.rarity.toLowerCase()}`}>{gang.rarity}</span>
          <h2 id={titleId}>{gang.name}</h2>
          <div className="segmented gang-modal__toggle" aria-label="Detail artwork view">
            <button aria-pressed={view === 'wardrobe'} onClick={() => setView('wardrobe')}><Shirt size={16} aria-hidden="true" />Wardrobe</button>
            <button aria-pressed={view === 'hideout'} onClick={() => setView('hideout')}><Warehouse size={16} aria-hidden="true" />Hideout</button>
          </div>
          <dl className="gang-facts">
            <div><dt><UserRound size={17} aria-hidden="true" />Vice leader</dt><dd>{gang.viceLeader}</dd></div>
            <div><dt><Warehouse size={17} aria-hidden="true" />Signature hideout</dt><dd>{gang.hideout}</dd></div>
          </dl>
          <div className="wardrobe-list"><h3>Three wardrobe looks</h3><ol>{gang.wardrobe.map((look) => <li key={look}><span>{String(gang.wardrobe.indexOf(look) + 1).padStart(2, '0')}</span>{look}</li>)}</ol></div>
        </div>
      </div>
    </div>
  );
}
