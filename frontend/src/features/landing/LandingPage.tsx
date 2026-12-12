import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Asterisk } from '../../components/glyphs/Asterisk';
import { Mosaic } from '../../components/mosaic/Mosaic';
import { useAuth } from '../auth/AuthContext';
import './Landing.css';

const PROOF = [
  { value: '6', label: 'pipeline stages' },
  { value: '1', label: 'reviewed import path' },
  { value: '0', label: 'unsourced answers' },
];

const ABOUT_FACTS = [
  ['Built for', 'Teams of two to twenty'],
  ['Lives beside', 'Your spreadsheet, not instead of it'],
  ['Answers from', 'Live candidate data and uploaded policy'],
];

export default function LandingPage() {
  const { user } = useAuth();
  const workspace = user ? '/app' : '/login';

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="Hiring Desk home">
          <span className="landing-brand__tile" aria-hidden="true">
            <Asterisk size={16} color="var(--cream)" />
          </span>
          <span>
            <span className="landing-brand__name">Hiring Desk</span>
            <span className="landing-brand__tag">recruiting workspace</span>
          </span>
        </Link>
        <nav className="landing-nav__links" aria-label="Landing navigation">
          <a href="#features">Features</a>
        </nav>
        <Link className="landing-nav__cta" to="/login">
          Log in <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>

      <>
      <main>
        <section className="landing-hero" aria-labelledby="landing-title">
          <p className="landing-eyebrow">
            <span aria-hidden="true">✻</span> /Recruiting desk/
          </p>
          <h1 id="landing-title">
            Hiring is admin work.
            <br />
            <span className="landing-hero__accent">Give it a proper desk.</span>
          </h1>
          <p className="landing-hero__sub">
            One place for messy imports, a tracked pipeline, and an assistant that answers from your
            own data — with the source attached.
          </p>
          <div className="landing-hero__actions">
            <Link className="landing-btn landing-btn--primary" to={workspace}>
              {user ? 'Open the workspace' : 'Start at the desk'}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a className="landing-btn" href="#features">
              See what is inside
            </a>
          </div>
          <dl className="landing-proof">
            {PROOF.map((item) => (
              <div key={item.label}>
                <dt className="landing-proof__value">{item.value}</dt>
                <dd className="landing-proof__label">{item.label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="features" className="landing-section" aria-labelledby="landing-features-title">
          <div className="landing-section__head">
            <p className="landing-eyebrow">
              <span aria-hidden="true">✻</span> /Features/
            </p>
            <h2 id="landing-features-title">
              Everything a small team <span>needs.</span>
            </h2>
          </div>
          <Mosaic variant="marketing" />
        </section>

        <section id="audit" className="landing-section landing-audit" aria-labelledby="landing-audit-title">
          <div className="landing-audit__copy">
            <p className="landing-eyebrow">
              <span aria-hidden="true">✻</span> /Audit/
            </p>
            <h2 id="landing-audit-title">
              No silent moves.
            </h2>
            <p>
              Every import, stage change, and approved assistant action is logged with who touched it
              and when. If a candidate moves from screening to interview, you can see the change, the
              source, and the person who approved it.
            </p>
            <p>
              The audit log is a read-only view for anyone with the audit permission. Admins can open it
              directly from the sidebar. Other teammates see it when they need to explain a decision, not
              as a record to edit.
            </p>
          </div>
          <dl className="landing-audit__facts">
            <div>
              <dt>Read-only</dt>
              <dd>Anyone with the audit permission can open it</dd>
            </div>
            <div>
              <dt>Who and when</dt>
              <dd>Each entry records the actor, the action, and the timestamp</dd>
            </div>
            <div>
              <dt>Source attached</dt>
              <dd>Import and assistant changes cite the conversation or import batch</dd>
            </div>
          </dl>
        </section>

        <section id="about" className="landing-section landing-about" aria-labelledby="landing-about-title">
          <div className="landing-about__copy">
            <p className="landing-eyebrow">
              <span aria-hidden="true">✻</span> /About/
            </p>
            <h2 id="landing-about-title">
              A quiet tool for <span>careful hiring.</span>
            </h2>
            <p>
              Hiring Desk keeps the work visible. Imports arrive with every change spelled out, stage
              moves leave a trail, and the assistant shows the passage it used. Nothing happens
              silently.
            </p>
            <p>
              It is deliberately small: six stages, one pipeline, a readable audit log. Enough
              structure to trust the numbers, not so much that your team stops using it.
            </p>
          </div>
          <dl className="landing-about__facts">
            {ABOUT_FACTS.map(([term, detail]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="landing-cta" aria-labelledby="landing-cta-title">
          <div>
            <p className="landing-eyebrow">
              <span aria-hidden="true">✻</span> /Ready/
            </p>
            <h2 id="landing-cta-title">Bring the messy file.</h2>
            <p>See the cleaned version before a single candidate moves.</p>
          </div>
          <Link className="landing-btn landing-btn--primary" to={workspace}>
            {user ? 'Open the workspace' : 'Sign in to the demo'}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>
    </>

      <footer className="landing-footer">
        <span>Hiring Desk</span>
        <span className="landing-footer__mono">a recruiting workspace, reviewed</span>
      </footer>
    </div>
  );
}
