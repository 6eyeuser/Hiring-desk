import { useEffect, useRef, type RefObject } from 'react';

type Props = { hostRef: RefObject<HTMLElement>; reduced: boolean };

/** A lagging cream square that grows over `[data-grow]` elements. */
export function CursorFollower({ hostRef, reduced }: Props) {
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const el = dot.current;
    if (!host || !el || reduced) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let scale = 1;
    let targetScale = 1;
    let last = performance.now();
    let raf = 0;

    const onMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;
      targetScale = (event.target as HTMLElement).closest('[data-grow]') ? 3.6 : 1;
      el.style.opacity = '1';
    };
    const onLeave = () => {
      el.style.opacity = '0';
    };

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const alpha = 1 - Math.exp(-12 * dt);
      x += (targetX - x) * alpha;
      y += (targetY - y) * alpha;
      scale += (targetScale - scale) * alpha;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, [hostRef, reduced]);

  return <div className="follower" ref={dot} aria-hidden="true" />;
}
