import { Fragment, useRef } from 'react';

import { CursorFollower } from './CursorFollower';
import { DemoChat } from './DemoChat';
import { PanelWires } from './PanelWires';
import { useCycleTyper } from './useCycleTyper';
import { useLetterField } from './useLetterField';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

const WORDS = ['Source.', 'Stage.', 'Approve.', 'Ask.', 'Hire.'] as const;
const TYPER = { typeMs: 70, deleteMs: 35, holdMs: 1600 };
const TICKER =
  'APPLIED → SCREENING → INTERVIEW → OFFER → HIRED  ✻  EVERY ANSWER CITED  ✻  EVERY CHANGE APPROVED  ✻  ';

/** Decorative right-hand panel: typing headline, demo conversation, wires and ticker. */
export function TypingPanel({ force }: { force?: { index: number; nonce: number } }) {
  const panelRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const typer = useCycleTyper(WORDS, TYPER, !reduced, force);
  useLetterField(panelRef, stackRef, !reduced);

  return (
    <aside className="login__right" ref={panelRef} aria-hidden="true">
      <PanelWires />
      <div className="typing__glow" />
      <div className="wirechip wirechip--a">
        <i />
        <i />
        <i />
      </div>
      <div className="wirechip wirechip--b">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="typing__content">
        <p className="typing__tag">✻ /What you get/</p>

        <div className="typing__stack" ref={stackRef} data-grow>
          {WORDS.map((word, wordIndex) => {
            const active = wordIndex === typer.index;
            const typed = active ? typer.count : 0;
            return (
              <div className="typing__word" key={word}>
                {word.split('').map((character, characterIndex) => (
                  <Fragment key={characterIndex}>
                    {active && !reduced && characterIndex === typed && <span className="caret" />}
                    <span data-letter className={characterIndex < typed ? 'letter is-typed' : 'letter'}>
                      {character}
                    </span>
                  </Fragment>
                ))}
                {active && !reduced && typed >= word.length && <span className="caret" />}
              </div>
            );
          })}
        </div>

        <DemoChat reduced={reduced} />
      </div>

      <div className="typing__ticker">
        <div className="typing__track">
          <span>{TICKER.repeat(3)}</span>
          <span>{TICKER.repeat(3)}</span>
        </div>
      </div>

      <CursorFollower hostRef={panelRef} reduced={reduced} />
    </aside>
  );
}
