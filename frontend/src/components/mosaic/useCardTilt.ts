import { useEffect, useRef } from 'react';

import { prefersReducedMotion } from './useEntranceOnce';

/**
 * Light pointer-depth layer for the mosaic cards. Transform-only, driven by
 * one pointermove listener per card and batched into a single rAF write.
 * Disabled for reduced motion and coarse pointers so the mosaic stays calm.
 */
export function useCardTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersReducedMotion()) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      return;
    }

    let frame = 0;
    let ratioX = 0;
    let ratioY = 0;

    const write = () => {
      frame = 0;
      node.style.setProperty('--ry', `${(ratioX * 5).toFixed(2)}deg`);
      node.style.setProperty('--rx', `${(-ratioY * 4).toFixed(2)}deg`);
      node.style.setProperty('--gx', `${(ratioX * 50 + 50).toFixed(1)}%`);
      node.style.setProperty('--gy', `${(ratioY * 50 + 50).toFixed(1)}%`);
      node.style.setProperty('--drift', `${(ratioX * 3).toFixed(2)}`);
      node.style.setProperty('--shift', `${(ratioX * 6).toFixed(2)}px`);
    };

    const onMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ratioX = (event.clientX - rect.left) / rect.width - 0.5;
      ratioY = (event.clientY - rect.top) / rect.height - 0.5;
      if (!frame) frame = window.requestAnimationFrame(write);
    };

    const reset = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      ratioX = 0;
      ratioY = 0;
      write();
    };

    node.addEventListener('pointermove', onMove, { passive: true });
    node.addEventListener('pointerleave', reset, { passive: true });
    return () => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', reset);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
