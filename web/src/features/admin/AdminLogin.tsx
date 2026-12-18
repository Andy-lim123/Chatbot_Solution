import { supabase } from "../../lib/support";
import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

export default function AdminLogin({
  onAuthenticate,
}: {
  onAuthenticate: (token: string) => void;
}) {
  const [token, setToken] = useState("");

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: token,
      });
      if (error || !data.session) {
        setError("Sign-in failed. Check your email and password.");
        return;
      }
      onAuthenticate(data.session.access_token);
      return;
    }
    if (token.trim()) onAuthenticate(token.trim());
  };

  return (
    <main className="admin-login">
      <section
        className="admin-login__intro"
        aria-labelledby="admin-login-title"
      >
        <Link to="/" className="admin-brand">
          <span>K</span>
          <strong>
            KALSADA<small>Operations</small>
          </strong>
        </Link>
        <div>
          <span className="admin-kicker">
            <ShieldCheck size={15} aria-hidden="true" />
            Restricted workspace
          </span>
          <h1 id="admin-login-title">Support dashboard</h1>
          <p>
            Manage the approved sources that inform player answers. Index new
            versions safely, review conflicts, and control what is active.
          </p>
        </div>
        <p className="admin-login__footnote">Kalsada admin console</p>
      </section>
      <section className="admin-login__panel">
        <form onSubmit={submit} className="admin-login__form">
          <span className="admin-login__icon">
            <KeyRound size={22} aria-hidden="true" />
          </span>
          <span className="admin-eyebrow">Administrator sign in</span>
          <h2>Dev admin access — Supabase login arrives in M4</h2>
          {supabase && (
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <label htmlFor="admin-token">
            {supabase ? "Password" : "Development token"}
          </label>
          <input
            id="admin-token"
            type="password"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            autoComplete="current-password"
            required
            autoFocus
          />
          <button
            className="admin-button admin-button--primary"
            type="submit"
            disabled={!token.trim()}
          >
            Sign in
            <ArrowRight size={17} aria-hidden="true" />
          </button>

          <Link to="/" className="admin-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to public website
          </Link>
        </form>
      </section>
    </main>
  );
}
