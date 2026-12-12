import { useEffect, useState } from 'react';

type Exchange = { q: string; a: string; cites: string[]; tone: 'answer' | 'unknown' | 'proposal' };

const SCRIPT: Exchange[] = [
  {
    q: 'Who can join within 30 days?',
    a: '4 candidates can join within 30 days.',
    cites: ['candidate:42', 'leave_policy.pdf p.2'],
    tone: 'answer',
  },
  {
    q: "What is the CEO's favorite color?",
    a: "I don't know. I could not find this in your data.",
    cites: [],
    tone: 'unknown',
  },
  {
    q: 'Move Ananya Iyer to Interview',
    a: 'Proposed: move Ananya Iyer to Interview. Awaiting your approval.',
    cites: ['candidate:17'],
    tone: 'proposal',
  },
];

type View = { q: string; a: string; cites: string[]; showCites: boolean; tone: Exchange['tone'] };

const EMPTY: View = { q: '', a: '', cites: [], showCites: false, tone: 'answer' };
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A looping typed conversation: grounded answer, an honest "I don't know", a proposal. */
export function DemoChat({ reduced }: { reduced: boolean }) {
  const [view, setView] = useState<View>(EMPTY);

  useEffect(() => {
    if (reduced) {
      const first = SCRIPT[0];
      setView({ q: first.q, a: first.a, cites: first.cites, showCites: true, tone: first.tone });
      return;
    }

    let cancelled = false;
    (async () => {
      let i = 0;
      while (!cancelled) {
        const exchange = SCRIPT[i % SCRIPT.length];
        setView({ ...EMPTY, cites: exchange.cites, tone: exchange.tone });
        for (let n = 1; n <= exchange.q.length; n += 1) {
          if (cancelled) return;
          setView((current) => ({ ...current, q: exchange.q.slice(0, n) }));
          await sleep(32);
        }
        await sleep(520);
        for (let n = 1; n <= exchange.a.length; n += 1) {
          if (cancelled) return;
          setView((current) => ({ ...current, a: exchange.a.slice(0, n) }));
          await sleep(20);
        }
        await sleep(260);
        if (cancelled) return;
        setView((current) => ({ ...current, showCites: true }));
        await sleep(2600);
        i += 1;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reduced]);

  return (
    <div className="chat" data-grow>
      <p className="chat__q">{view.q}</p>
      <p className={`chat__a chat__a--${view.tone}`}>{view.a}</p>
      <div className={view.showCites ? 'chat__cites is-in' : 'chat__cites'}>
        {view.cites.map((cite) => (
          <span className="chip" key={cite}>
            [{cite}]
          </span>
        ))}
        {view.tone === 'proposal' && view.showCites && <span className="chip chip--pending">awaiting approval</span>}
      </div>
    </div>
  );
}
