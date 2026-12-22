// Tic Tac Toe title effect: the word drawn twice and offset along a cut.
import type { CSSProperties } from 'react';

/**
 * Text that has been cut in two by a katana: two copies of the text,
 * clipped along a diagonal, the lower half knocked out of line, with a red cut between.
 */
export function Sliced({
  text,
  className = '',
  shift = 0.06,
  tilt = 12,
  as: Tag = 'span',
  style,
}: {
  text: string;
  className?: string;
  /** How far the lower half slides, in em. */
  shift?: number;
  /** Vertical drop of the cut from left to right, in percent of the height. */
  tilt?: number;
  as?: 'span' | 'h1' | 'h2' | 'p';
  style?: CSSProperties;
}) {
  const a = 50 + tilt;
  const b = 50 - tilt;
  const vars = { '--a': `${a}%`, '--b': `${b}%`, '--shift': `${shift}em`, ...style } as CSSProperties;
  return (
    <Tag className={`sliced ${className}`} style={vars} aria-label={text}>
      <span className="sliced-ghost" aria-hidden="true">{text}</span>
      <span className="sliced-top" aria-hidden="true">{text}</span>
      <span className="sliced-bottom" aria-hidden="true">{text}</span>
      <svg className="sliced-cut" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line x1="-4" y1={a + 0.08 * tilt} x2="104" y2={b - 0.08 * tilt} vectorEffect="non-scaling-stroke" />
      </svg>
    </Tag>
  );
}
