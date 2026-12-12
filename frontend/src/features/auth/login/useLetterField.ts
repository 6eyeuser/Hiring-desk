import { useEffect, type RefObject } from 'react';

/**
 * Letters near the pointer brighten and lift, and a glow follows the pointer.
 * With no pointer movement for four seconds the effect drifts on its own so the
 * panel never looks dead.
 */
export function useLetterField(
  panelRef: RefObject<HTMLElement>,
  stackRef: RefObject<HTMLElement>,
  enabled: boolean,
) {
  useEffect(() => {
    const panel = panelRef.current;
    const stack = stackRef.current;
    if (!panel || !stack) return;

    let pointerX = 0;
    let pointerY = 0;
    let lastMove = -Infinity;
    let raf = 0;
    let last = performance.now();
    const levels = new WeakMap<HTMLElement, number>();

    const onMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      lastMove = performance.now();
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty('--mx', `${((event.clientX - rect.left) / rect.width) * 100}%`);
      panel.style.setProperty('--my', `${((event.clientY - rect.top) / rect.height) * 100}%`);
    };
    const onLeave = () => {
      lastMove = -Infinity;
    };

    panel.addEventListener('pointermove', onMove);
    panel.addEventListener('pointerleave', onLeave);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || !enabled) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const unit = parseFloat(getComputedStyle(panel).fontSize) || 10;
      const panelRect = panel.getBoundingClientRect();
      const active = now - lastMove < 4000;

      let targetX = pointerX;
      let targetY = pointerY;
      if (!active) {
        const t = now / 1000;
        targetX = panelRect.left + panelRect.width * (0.5 + 0.34 * Math.sin(t * 0.7));
        targetY = panelRect.top + panelRect.height * (0.45 + 0.25 * Math.sin(t * 0.45));
      }

      const rect = stack.getBoundingClientRect();
      const radius = 22 * unit;
      const alpha = 1 - Math.exp(-8 * dt);

      stack.querySelectorAll<HTMLElement>('[data-letter]').forEach((el) => {
        const cx = rect.left + el.offsetLeft + el.offsetWidth / 2;
        const cy = rect.top + el.offsetTop + el.offsetHeight / 2;
        const target = Math.max(0, 1 - Math.hypot(cx - targetX, cy - targetY) / radius);
        const prev = levels.get(el) ?? 0;
        const next = prev + (target - prev) * alpha;
        levels.set(el, next);
        el.style.setProperty('--k', next.toFixed(3));
      });
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      panel.removeEventListener('pointermove', onMove);
      panel.removeEventListener('pointerleave', onLeave);
    };
  }, [panelRef, stackRef, enabled]);
}
