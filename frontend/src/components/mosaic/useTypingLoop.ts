import { useEffect, useRef, useState } from 'react';

import { prefersReducedMotion } from './useEntranceOnce';

/**
 * Idle typing loop for the marketing search bar. Pauses on hover, and stays
 * static (first example) under reduced motion.
 */
export function useTypingLoop(examples: readonly string[], typeMs = 45, holdMs = 1800) {
  const [text, setText] = useState(() => (prefersReducedMotion() ? examples[0] : ''));
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (prefersReducedMotion()) {
      setText(examples[0]);
      return;
    }

    let cancelled = false;
    let timer = 0;
    let index = 0;
    let chars = 0;
    let deleting = false;

    const schedule = (delay: number) => {
      timer = window.setTimeout(tick, delay);
    };

    const tick = () => {
      if (cancelled) return;
      if (pausedRef.current) {
        schedule(120);
        return;
      }
      const current = examples[index];
      if (!deleting) {
        chars += 1;
        setText(current.slice(0, chars));
        if (chars >= current.length) {
          deleting = true;
          schedule(holdMs);
        } else {
          schedule(typeMs);
        }
      } else {
        chars -= 1;
        setText(current.slice(0, Math.max(0, chars)));
        if (chars <= 0) {
          deleting = false;
          index = (index + 1) % examples.length;
          schedule(320);
        } else {
          schedule(typeMs / 2);
        }
      }
    };

    schedule(600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [examples, typeMs, holdMs]);

  return { text, setPaused };
}
