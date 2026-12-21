import { useId, type ReactNode } from 'react';
import type { Player } from '../game';
import { INK_IMG, PATHS } from '../ink';

type Layer = { img: string; path?: string; width?: number; cls: string };

/**
 * One mark = a few pre-baked ink images. While a mark is being drawn, each
 * image sits under a mask whose stroke draws on, so the brush still runs
 * along its path; once drawn, the images show as they are.
 */
function InkMark({ kind, animate, layers, children }: { kind: string; animate: boolean; layers: Layer[]; children?: ReactNode }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg className={`mark ${kind} ${animate ? 'draw' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
      {animate && (
        <defs>
          {layers.map((l, i) =>
            l.path ? (
              <mask key={i} id={`${uid}m${i}`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140">
                <path className={`stroke ${l.cls}`} pathLength={1} d={l.path} fill="none" stroke="#fff" strokeWidth={(l.width ?? 14) + 14} strokeLinecap="round" />
              </mask>
            ) : null,
          )}
        </defs>
      )}
      {layers.map((l, i) => (
        <image
          key={i}
          className={l.path ? 'ink' : l.cls}
          href={l.img}
          x="-20"
          y="-20"
          width="140"
          height="140"
          mask={animate && l.path ? `url(#${uid}m${i})` : undefined}
        />
      ))}
      {children}
    </svg>
  );
}

/** AKA: a red ensō, the single-stroke Zen circle, left open at the top right, with a flick of ink where the brush lifted. */
export function AkaMark({ animate = true }: { animate?: boolean }) {
  return (
    <InkMark
      kind="aka"
      animate={animate}
      layers={[
        { img: INK_IMG.aka1, path: PATHS.aka1, width: 14, cls: 's1' },
        { img: INK_IMG.aka2, path: PATHS.aka2, width: 5, cls: 's2' },
        { img: INK_IMG.akaSun, cls: 'sun' },
      ]}
    />
  );
}

/** KURO: two crossed black brush cuts, drawn one after the other. */
export function KuroMark({ animate = true }: { animate?: boolean }) {
  return (
    <InkMark
      kind="kuro"
      animate={animate}
      layers={[
        { img: INK_IMG.kuro1, path: PATHS.kuro1, width: 14, cls: 's1' },
        { img: INK_IMG.kuro2, path: PATHS.kuro2, width: 12, cls: 's2' },
      ]}
    >
      <path className="glint" d="M30 26 L70 74" stroke="var(--paper)" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </InkMark>
  );
}

export function Mark({ player, animate }: { player: Player; animate?: boolean }) {
  return player === 'AKA' ? <AkaMark animate={animate} /> : <KuroMark animate={animate} />;
}
