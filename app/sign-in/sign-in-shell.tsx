import Link from "next/link";
import type { ReactNode } from "react";
import "./sign-in.css";

export function SignInShell({ children }: { children: ReactNode }) {
  const year = new Date().getUTCFullYear();
  return (
    <main className="em2-signin">
      <aside className="em2-signin__hero" aria-label="EM² Catering Platform">
        <Link className="em2-signin__wordmark" href="/" aria-label="EM² Catering Platform home">
          <strong>Em<sup>2</sup></strong>
          <span>Catering Platform</span>
        </Link>
        <div className="em2-signin__caption">
          <p className="em2-signin__statement">Your catering<br className="em2-signin__desktop-break" /> workspace.</p>
          <p>Menus, recipes and events, all in one place.</p>
        </div>
      </aside>
      <section className="em2-signin__panel" aria-label="Workspace sign-in">
        <div className="em2-signin__auth">
          <div className="em2-signin__rule" aria-hidden="true" />
          {children}
        </div>
        <footer className="em2-signin__foot">© {year > 2025 ? `2025–${year}` : "2025"} <a href="https://intaillium.com/">IntAillium Ltd.</a></footer>
      </section>
    </main>
  );
}
