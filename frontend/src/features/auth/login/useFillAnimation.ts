import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Types a value into a field over roughly `totalMs`. With `instant` (reduced
 * motion) the value appears at once.
 */
export function useFillAnimation(instant: boolean) {
  const intervals = useRef<number[]>([]);
  const settle = useRef<number | undefined>(undefined);
  const [filling, setFilling] = useState(false);

  const cancel = useCallback(() => {
    intervals.current.forEach((id) => window.clearInterval(id));
    intervals.current = [];
    if (settle.current) window.clearTimeout(settle.current);
    setFilling(false);
  }, []);

  const fill = useCallback(
    (target: string, set: (value: string) => void, totalMs = 350) => {
      if (instant || target.length === 0) {
        set(target);
        return;
      }
      setFilling(true);
      let n = 0;
      const every = totalMs / target.length;
      const id = window.setInterval(() => {
        n += 1;
        set(target.slice(0, n));
        if (n >= target.length) window.clearInterval(id);
      }, every);
      intervals.current.push(id);
      if (settle.current) window.clearTimeout(settle.current);
      settle.current = window.setTimeout(() => setFilling(false), totalMs + 150);
    },
    [instant],
  );

  useEffect(() => cancel, [cancel]);

  return { fill, cancel, filling };
}
