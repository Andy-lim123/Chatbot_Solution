import { ArrowRight, MessageCircle, UsersRound, Ticket, Warehouse, Map, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ConceptArt } from '../components/Art';
import { useChat } from '../features/chat/ChatContext';
import { game, gangs, wardrobeLookCount } from '../lib/catalogue';

const stepIcons = [UsersRound, Ticket, Warehouse, Map];

export default function HomePage() {
  const { openChat } = useChat();
  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__content">
            <span className="status-badge"><span />In development</span>
            <p className="hero__kicker">A Filipino street story</p>
            <h1>KALSADA<span>.</span></h1>
            <p className="hero__tagline">{game.tagline}</p>
            <p className="hero__lede">Build your crew. Shape your hideout. Make the neighborhood yours.</p>
            <div className="hero__actions"><Link className="button button--gold" to="/guide">Explore the game<ArrowRight size={18} aria-hidden="true" /></Link><button className="button button--ghost" onClick={openChat}><MessageCircle size={18} aria-hidden="true" />Open support</button></div>
            <p className="hero__note"><ShieldCheck size={15} aria-hidden="true" />No release date has been confirmed.</p>
          </div>
          <div className="hero__visual">
            <ConceptArt src="/assets/art/neon-street-concept.png" alt="Character standing on a neon-lit city street in owner-supplied Kurogane District concept art" caption="Kurogane District visual exploration · not released gameplay" eager />
            <span className="hero__vertical">THE STREETS HAVE A NAME</span>
          </div>
        </div>
        <div className="container hero__stats" aria-label="Game collection overview"><div><strong>{gangs.length}</strong><span>Gangs to discover</span></div><div><strong>{wardrobeLookCount}</strong><span>Wardrobe designs</span></div><div><strong>04</strong><span>Hideout tiers</span></div><div><strong>01</strong><span>District to call home</span></div></div>
      </section>

      <section className="section home-manifesto">
        <div className="container split-heading"><div><span className="eyebrow">Welcome to the neighborhood</span><h2>Every corner<br />has a crew.</h2></div><div><p>Kalsada is an original Roblox game in development, set in a Filipino urban district. Start with a free crew and grow your presence one hideout at a time.</p><Link className="text-link" to="/gangs">Meet all {gangs.length} gangs<ArrowRight size={17} aria-hidden="true" /></Link></div></div>
        <div className="container guide-strip">
          {game.guideSteps.map((step, index) => { const Icon = stepIcons[index]; return <Link to="/guide" className="guide-step" key={step}><span className="guide-step__number">0{index + 1}</span><Icon aria-hidden="true" /><p>{step}</p><ArrowRight className="guide-step__arrow" size={18} aria-hidden="true" /></Link>; })}
        </div>
      </section>

      <section className="section section--ink home-collection">
        <div className="container collection-grid">
          <div className="collection-copy"><span className="eyebrow">Wear your identity</span><h2>One district.<br />Thirteen ways<br />to show up.</h2><p>From everyday workwear to mythic statement pieces, every gang has three distinct wardrobe concepts and a signature place to gather.</p><Link className="button button--outline" to="/gangs">Browse the collection<ArrowRight size={18} aria-hidden="true" /></Link></div>
          <ConceptArt src="/assets/art/wardrobe-concept-sheet.png" alt="Owner-supplied sheet of member and vice leader outfit concepts for thirteen gangs" caption="Original wardrobe design sheet · current gang details follow the Kalsada catalogue" />
        </div>
      </section>

      <section className="section home-hideouts">
        <div className="container hideout-feature">
          <ConceptArt src="/assets/art/hideouts-concept-sheet.png" alt="Owner-supplied architectural concept sheet showing gang hideout progression" caption="Early hideout design exploration · not released gameplay" />
          <div><span className="eyebrow">Room for the whole crew</span><h2>Start small.<br />Build your stronghold.</h2><p>Upgrade through four visual hideout tiers. Active NPC capacity grows from 3 to 9, with your vice leader counting toward the shared cap.</p><div className="capacity-line">{[3, 5, 7, 9].map((capacity, index) => <span key={capacity}><small>T0{index + 1}</small><strong>{capacity}</strong><em>NPCs</em></span>)}</div><Link className="text-link" to="/hideouts">Explore hideout progression<ArrowRight size={17} aria-hidden="true" /></Link></div>
        </div>
      </section>

      <section className="section home-support"><div className="container support-banner"><div><span className="eyebrow">Questions from the street?</span><h2>We’re here to help.</h2><p>Browse the player FAQ or open support. If the answer needs a person, you can request human escalation.</p></div><div className="support-banner__actions"><Link className="button button--ghost" to="/faq">Read the FAQ</Link><button className="button button--gold" onClick={openChat}>Chat with support<MessageCircle size={18} aria-hidden="true" /></button></div></div></section>
    </>
  );
}
