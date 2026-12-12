import { useState } from 'react';

import { SearchGlyph } from '../../glyphs/SearchGlyph';
import { SUGGESTED_PROMPTS } from '../../../lib/constants';
import { SEARCH_EXAMPLES } from '../sampleData';
import { useCardTilt } from '../useCardTilt';
import { useTypingLoop } from '../useTypingLoop';
import type { MosaicVariant } from '../types';

interface AskSearchProps {
  variant: MosaicVariant;
  onAsk?: (question: string) => void;
}

export function AskSearch({ variant, onAsk }: AskSearchProps) {
  const tiltRef = useCardTilt<HTMLElement>();
  const [question, setQuestion] = useState('');
  const live = variant === 'live';
  const { text, setPaused } = useTypingLoop(SEARCH_EXAMPLES);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) onAsk?.(trimmed);
  };

  return (
    <article
      ref={tiltRef}
      className="mosaic__card mosaic-card search"
      aria-label={live ? 'Ask the assistant' : 'Ask anything, see the source'}
    >
      <span className="mosaic-glare" aria-hidden="true" />
      <h2 className="search__title">
        Ask anything,
        <br />
        see the source
      </h2>

      {live ? (
        <form
          className="search-bar search-bar--live"
          onSubmit={(event) => {
            event.preventDefault();
            submit(question);
          }}
        >
          <span className="search-bar__disc">
            <SearchGlyph size={17} />
          </span>
          <input
            className="search-bar__input"
            aria-label="Ask the assistant a question"
            placeholder="Who can join within 30 days?"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button type="submit" className="search-bar__source" aria-label="Ask the assistant">
            ASK
          </button>
        </form>
      ) : (
        <div
          className="search-bar"
          role="search"
          aria-label="Example question: Who can join within 30 days?"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <span className="search-bar__disc">
            <SearchGlyph size={17} />
          </span>
          <span className="search-bar__text" aria-hidden="true">
            {text}
            <span className="search-bar__caret" />
          </span>
          <span className="search-bar__source">SOURCED</span>
        </div>
      )}

      {live ? (
        <div className="search__chips">
          {SUGGESTED_PROMPTS.slice(0, 3).map((prompt) => (
            <button key={prompt} type="button" className="search-chip" onClick={() => submit(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
      ) : null}
    </article>
  );
}
