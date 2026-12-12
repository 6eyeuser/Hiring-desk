import { useEffect, useRef, useState } from 'react';

export type EntranceState = 'pending' | 'running' | 'done';

const RUN_MS = 1850;
const FAILSAFE_MS = 2400;
const FONT_DEADLINE_MS = 700;

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useEntranceOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const startedRef = useRef(false);
  const [state, setState] = useState<EntranceState>(() =>
    prefersReducedMotion() ? 'done' : 'pending',
  );

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersReducedMotion()) {
      setState('done');
      return;
    }

    let cancelled = false;
    let doneTimer = 0;
    let failsafe = 0;

    const run = () => {
      if (startedRef.current || cancelled) return;
      startedRef.current = true;
      const fonts = document.fonts?.ready ?? Promise.resolve();
      const deadline = new Promise((resolve) => window.setTimeout(resolve, FONT_DEADLINE_MS));
      void Promise.race([fonts, deadline]).then(() => {
        if (cancelled) return;
        setState('running');
        doneTimer = window.setTimeout(() => {
          if (!cancelled) setState('done');
        }, RUN_MS);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          run();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(node);

    failsafe = window.setTimeout(() => {
      const rect = node.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (inView) {
        observer.disconnect();
        run();
      }
    }, FAILSAFE_MS);

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(failsafe);
      window.clearTimeout(doneTimer);
    };
  }, []);

  return { ref, state };
}
