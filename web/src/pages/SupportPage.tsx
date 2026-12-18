import { MessageCircle, Search, UserRound, ShieldCheck, ArrowRight } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import { useChat } from '../features/chat/ChatContext';

export default function SupportPage() {
  const { openChat } = useChat();
  return (
    <>
      <PageIntro eyebrow="Player support" title="Help, without the runaround." description="Start with the support chat for game information. For account concerns, bugs, payments, security issues, or unanswered questions, ask for a human." />
      <section className="section support-page"><div className="container support-grid"><div className="support-primary"><MessageCircle size={40} strokeWidth={1.3} aria-hidden="true" /><span className="eyebrow">Start a conversation</span><h2>Tell us what’s happening.</h2><p>The support widget connects to the Kalsada API when it is available. Answers may include expandable knowledge sources. If the service is offline, the widget will say so and let you retry.</p><button className="button button--gold" onClick={openChat}>Open support chat<ArrowRight size={18} aria-hidden="true" /></button><p className="support-status-note">No live agent or AI availability is implied until the service responds.</p></div><div className="support-steps"><article><Search aria-hidden="true" /><div><span>01</span><h3>Ask your question</h3><p>Try a suggested question or write in English or Filipino.</p></div></article><article><MessageCircle aria-hidden="true" /><div><span>02</span><h3>Check the answer</h3><p>Expand available sources to see what information supports the response.</p></div></article><article><UserRound aria-hidden="true" /><div><span>03</span><h3>Escalate when needed</h3><p>Create a support request for a person. Delivery status is shown honestly.</p></div></article></div></div></section>
      <section className="section section--ink"><div className="container safety-banner"><ShieldCheck aria-hidden="true" /><div><span className="eyebrow">Keep your account safe</span><h2>Your secrets stay yours.</h2><p>Never send passwords, one-time codes, or payment card details in chat. Kalsada support does not have live Roblox account access.</p></div></div></section>
    </>
  );
}
