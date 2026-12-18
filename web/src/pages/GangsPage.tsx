import { useMemo, useState } from 'react';
import { Shirt, Warehouse } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import GangCard from '../components/GangCard';
import GangModal from '../components/GangModal';
import { gangs } from '../lib/catalogue';
import { RARITIES } from '../types/catalogue';
import type { Gang, GalleryView, Rarity } from '../types/catalogue';

type RarityFilter = Rarity | 'All';

export default function GangsPage() {
  const [filter, setFilter] = useState<RarityFilter>('All');
  const [view, setView] = useState<GalleryView>('wardrobe');
  const [selected, setSelected] = useState<Gang | null>(null);
  const filteredGangs = useMemo(() => filter === 'All' ? gangs : gangs.filter((gang) => gang.rarity === filter), [filter]);
  return (
    <>
      <PageIntro eyebrow="The Kalsada collection" title="Choose your people." description="Thirteen gangs. Six rarities. Three wardrobe looks and one signature hideout for every crew. Open a gang to see the full catalogue details." />
      <section className="section gangs-page"><div className="container">
        <div className="collection-toolbar">
          <div className="filter-group" aria-label="Filter gangs by rarity">{(['All', ...RARITIES] as RarityFilter[]).map((rarity) => <button key={rarity} aria-pressed={filter === rarity} onClick={() => setFilter(rarity)}>{rarity}<span>{rarity === 'All' ? gangs.length : gangs.filter((gang) => gang.rarity === rarity).length}</span></button>)}</div>
          <div className="segmented" aria-label="Gang artwork view"><button aria-pressed={view === 'wardrobe'} onClick={() => setView('wardrobe')}><Shirt size={16} aria-hidden="true" />Wardrobe</button><button aria-pressed={view === 'hideout'} onClick={() => setView('hideout')}><Warehouse size={16} aria-hidden="true" />Hideouts</button></div>
        </div>
        <div className="results-line"><p aria-live="polite">Showing <strong>{filteredGangs.length}</strong> of {gangs.length} gangs</p><span>Owner concept art · former project name</span></div>
        <div className="gang-grid">{filteredGangs.map((gang) => <GangCard key={gang.id} gang={gang} view={view} onSelect={setSelected} />)}</div>
      </div></section>
      {selected && <GangModal gang={selected} initialView={view} onClose={() => setSelected(null)} />}
    </>
  );
}
