import { UsersRound, Info } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import { ConceptArt, TierArtwork } from '../components/Art';
import { game, hideoutTiers } from '../lib/catalogue';

export default function HideoutsPage() {
  return (
    <>
      <PageIntro eyebrow="Hideout progression" title="Make room for your crew." description="Four visual tiers take your base from a corner spot to a stronghold. Each upgrade raises the shared active NPC capacity." />
      <section className="section tiers-section"><div className="container tier-grid">{hideoutTiers.map((tier) => <article className="tier-card" key={tier.tier}><div className="tier-card__top"><span>TIER 0{tier.tier}</span><span>Planned progression</span></div><TierArtwork tier={tier} /><div className="tier-card__body"><h2>{tier.name.replace(/^Tier \d — /, '')}</h2><div className="tier-capacity"><strong>{tier.activeNpcCapacity}</strong><span>active<br />NPCs</span><div className="capacity-dots" aria-label={`${tier.activeNpcCapacity} active NPC slots`}>{Array.from({ length: 9 }, (_, index) => <i key={index} className={index < tier.activeNpcCapacity ? 'is-active' : ''} />)}</div></div></div></article>)}</div></section>
      <section className="section section--ink"><div className="container roster-grid"><div><span className="eyebrow">One shared capacity</span><h2>Your right hand<br />takes a slot, too.</h2><p>{game.rosterConcept}</p><p className="info-note"><Info size={18} aria-hidden="true" />The player leader is separate from the active NPC capacity. The vice leader is included in that capacity.</p></div><div className="roster-visual" aria-label="Roster concept: one leader and nine NPC members"><div className="roster-leader"><UsersRound aria-hidden="true" /><strong>01</strong><span>Player leader</span></div><div className="roster-npcs">{Array.from({ length: 9 }, (_, index) => <div key={index}><span>{String(index + 1).padStart(2, '0')}</span><small>{index === 0 ? 'Vice' : 'NPC'}</small></div>)}</div><p>09 NPC members · vice + eight others</p></div></div></section>
      <section className="section"><div className="container hideout-concept"><ConceptArt src="/assets/art/hideouts-concept-sheet.png" alt="Full owner-supplied Kurogane District gang hideouts design sheet" caption="Early architectural exploration · names in this former-project artwork may differ from the current catalogue" /><div className="hideout-concept__copy"><span className="eyebrow">Behind the concepts</span><h2>A home that grows with the gang.</h2><p>The original artwork explores how different crews could express themselves through their spaces. Current hideout names and capacities are defined by the Kalsada catalogue.</p></div></div></section>
    </>
  );
}
