import { useEffect, useState } from 'react';

type Opts = { typeMs: number; deleteMs: number; holdMs: number };
export type TyperState = { index: number; count: number };

/**
 * Types a word, holds it, deletes it, then moves to the next one on a loop.
 * `force` jumps to a specific word and restarts the cycle when its nonce changes.
 */
export function useCycleTyper(
  words: readonly string[],
  opts: Opts,
  enabled: boolean,
  force?: { index: number; nonce: number },
): TyperState {
  const startIndex = force?.index ?? 0;
  const [state, setState] = useState<TyperState>({
    index: startIndex,
    count: enabled ? 0 : words[startIndex].length,
  });

  useEffect(() => {
    if (!enabled) {
      setState({ index: startIndex, count: words[startIndex].length });
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let index = startIndex;
    let count = 0;
    let phase: 'typing' | 'deleting' = 'typing';

    const publish = () => setState({ index, count });

    const tick = () => {
      if (cancelled) return;
      const word = words[index];
      if (phase === 'typing') {
        count += 1;
        publish();
        if (count >= word.length) {
          timer = setTimeout(() => {
            phase = 'deleting';
            tick();
          }, opts.holdMs);
          return;
        }
        timer = setTimeout(tick, opts.typeMs);
      } else {
        count -= 1;
        publish();
        if (count <= 0) {
          index = (index + 1) % words.length;
          phase = 'typing';
          timer = setTimeout(tick, 280);
          return;
        }
        timer = setTimeout(tick, opts.deleteMs);
      }
    };

    publish();
    timer = setTimeout(tick, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, force?.nonce, startIndex, words, opts.typeMs, opts.deleteMs, opts.holdMs]);

  return state;
}
