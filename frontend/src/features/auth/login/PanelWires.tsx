import type { CSSProperties } from 'react';

const PATHS = [
  'M0 120 H90 Q106 120 106 136 V250 Q106 266 122 266 H220',
  'M0 520 H60 Q76 520 76 504 V430 Q76 414 92 414 H300',
  'M716 200 H640 Q624 200 624 216 V340 Q624 356 608 356 H520',
  'M716 610 H650 Q634 610 634 594 V520 Q634 504 618 504 H430',
  'M0 700 H140 Q156 700 156 716 V860',
];

const PULSE = [
  { d: PATHS[0], dur: '7s', delay: '-1s' },
  { d: PATHS[2], dur: '9s', delay: '-4s' },
  { d: PATHS[3], dur: '8s', delay: '-2s' },
  { d: PATHS[4], dur: '11s', delay: '-6s' },
];

/** Circuit lines with amber pulses travelling along them. */
export function PanelWires() {
  return (
    <svg className="wires" viewBox="0 0 716 860" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {PATHS.map((d) => (
        <path key={d} d={d} className="wire wire--base" />
      ))}
      {PULSE.map((pulse) => (
        <path
          key={pulse.d}
          d={pulse.d}
          pathLength={100}
          className="wire wire--pulse"
          style={{ '--d': pulse.dur, '--delay': pulse.delay } as CSSProperties}
        />
      ))}
    </svg>
  );
}
