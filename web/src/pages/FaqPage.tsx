import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import { faq } from '../lib/catalogue';
import { useChat } from '../features/chat/ChatContext';

export default function FaqPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const { openChat } = useChat();
  return (
    <>
      <PageIntro eyebrow="Player FAQ" title="Straight answers." description="The current confirmed details about Kalsada, its crew roster, currencies, and development status." />
      <section className="section faq-section"><div className="container faq-layout"><div className="faq-list">{faq.map((item, index) => { const isOpen = openIndex === index; return <article className={`faq-item${isOpen ? ' is-open' : ''}`} key={item.q}><h2><button aria-expanded={isOpen} aria-controls={`faq-answer-${index}`} onClick={() => setOpenIndex(isOpen ? null : index)}><span><small>{String(index + 1).padStart(2, '0')}</small>{item.q}</span><ChevronDown aria-hidden="true" /></button></h2><div id={`faq-answer-${index}`} hidden={!isOpen}><p>{item.a}</p></div></article>; })}</div><aside className="faq-aside"><span className="eyebrow">Still wondering?</span><h2>Ask support.</h2><p>Use the chat for game information and player support. If the service cannot answer confidently, request a human.</p><button className="button button--gold" onClick={openChat}>Open support chat<MessageCircle size={18} aria-hidden="true" /></button><small>Never share passwords or payment details in chat.</small></aside></div></section>
    </>
  );
}
