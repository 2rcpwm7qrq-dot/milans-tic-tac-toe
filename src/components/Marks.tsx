import type { Player } from '../game';

/** Shared SVG defs: an ink-bleed filter that roughens every brush stroke. */
export function InkDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="ink" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ink-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}

/** AKA: a red ensō, the single-stroke Zen circle, left open at the top. */
export function AkaMark({ animate = true }: { animate?: boolean }) {
  return (
    <svg className={`mark aka ${animate ? 'draw' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
      <g filter="url(#ink)">
        <path
          className="stroke s1"
          pathLength={1}
          d="M62 16 C34 10 13 30 16 55 C19 80 46 90 66 82 C86 74 90 48 80 32 C76 25 70 21 63 19"
          fill="none"
          stroke="var(--red)"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <path
          className="stroke s2"
          pathLength={1}
          d="M30 30 C24 40 24 56 31 66"
          fill="none"
          stroke="var(--red)"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
      <circle className="sun" cx="50" cy="50" r="9" fill="var(--red)" filter="url(#ink-soft)" />
    </svg>
  );
}

/** KURO: two crossed black brush cuts, drawn one after the other. */
export function KuroMark({ animate = true }: { animate?: boolean }) {
  return (
    <svg className={`mark kuro ${animate ? 'draw' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
      <g filter="url(#ink)">
        <path
          className="stroke s1"
          pathLength={1}
          d="M18 16 C40 36 60 58 84 86"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          className="stroke s2"
          pathLength={1}
          d="M84 14 C62 38 40 60 15 84"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </g>
      <path className="glint" d="M30 26 L70 74" stroke="var(--paper)" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export function Mark({ player, animate }: { player: Player; animate?: boolean }) {
  return player === 'AKA' ? <AkaMark animate={animate} /> : <KuroMark animate={animate} />;
}
