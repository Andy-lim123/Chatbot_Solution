import { UsersRound, Ticket, Warehouse, Map, ArrowRight, Coins, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageIntro from '../components/PageIntro';
import { ConceptArt } from '../components/Art';
import { game } from '../lib/catalogue';

const stepIcons = [UsersRound, Ticket, Warehouse, Map];
const stepCopy = [
  'Your first crew is free, so you can begin without buying a gang.',
  'Cash and summon tickets are separate currencies earned through play.',
  'A larger hideout increases how many NPC members can be active at once.',
  'Take your squad into the neighborhood and continue building your crew.',
];

export default function GuidePage() {
  return (
    <>
      <PageIntro eyebrow="Player field guide" title="Find your footing." description="Your path from a free starter crew to a district-ready squad. Mechanics shown here are planned while Kalsada is in development."><span className="status-badge"><span />Planned mechanics</span></PageIntro>
      <section className="section guide-page"><div className="container guide-list">{game.guideSteps.map((step, index) => { const Icon = stepIcons[index]; return <article className="guide-row" key={step}><span className="guide-row__number">0{index + 1}</span><div className="guide-row__icon"><Icon aria-hidden="true" /></div><div><h2>{step}</h2><p>{stepCopy[index]}</p></div></article>; })}</div></section>
      <section className="section section--ink"><div className="container currency-grid"><div><span className="eyebrow">Know your currencies</span><h2>Two wallets.<br />Different jobs.</h2><p>Cash and summon tickets are not interchangeable. Exact summon costs and drop odds have not been confirmed.</p></div><div className="currency-cards">{game.currencies.map((currency, index) => <article key={currency.key}>{index === 0 ? <Coins aria-hidden="true" /> : <Ticket aria-hidden="true" />}<span>0{index + 1}</span><h3>{currency.name}</h3><p>{currency.note}</p></article>)}</div></div></section>
      <section className="section"><div className="container guide-art"><ConceptArt src="/assets/art/summon-interface-concept.png" alt="Early owner-supplied interface concepts for gang summoning and gang acquisition" caption="Early interface exploration · any values or odds shown in art are not confirmed game rules" /><div><span className="eyebrow">Concept, not a promise</span><h2>The look is taking shape.</h2><p>This owner-supplied art explores the original Kurogane District interface. Kalsada’s current confirmed rules come from the catalogue, not numbers visible inside concept images.</p><p className="info-note"><Info size={18} aria-hidden="true" />No final prices, release date, summon costs, or drop odds are confirmed.</p><Link to="/gangs" className="text-link">See the current gang roster<ArrowRight size={17} aria-hidden="true" /></Link></div></div></section>
    </>
  );
}
