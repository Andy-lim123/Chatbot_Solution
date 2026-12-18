import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return <section className="section not-found"><div className="container"><span className="eyebrow">404 · Wrong turn</span><h1>This alley leads nowhere.</h1><p>The page you requested does not exist.</p><Link className="button button--gold" to="/"><ArrowLeft size={18} aria-hidden="true" />Back to Kalsada</Link></div></section>;
}
