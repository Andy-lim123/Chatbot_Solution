import type { ReactNode } from 'react';

export default function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return (
    <section className="page-intro">
      <div className="container page-intro__grid">
        <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div>
        <div className="page-intro__copy"><p>{description}</p>{children}</div>
      </div>
    </section>
  );
}
