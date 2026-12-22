// Rules tests for Tic Tac Toe: every winning line, draws, and illegal moves.
import { describe, expect, it } from 'vitest';
import { LINES, emptyBoard, evaluate, place } from './game';

describe('evaluate', () => {
  it('finds every one of the 8 winning lines for both players', () => {
    for (const p of ['AKA', 'KURO'] as const) {
      for (const line of LINES) {
        const b = emptyBoard();
        line.forEach((i) => (b[i] = p));
        const o = evaluate(b);
        expect(o.winner).toBe(p);
        expect(o.line).toEqual(line);
      }
    }
  });

  it('reports a draw on a full board with no line', () => {
    const b = ['AKA', 'KURO', 'AKA', 'AKA', 'KURO', 'KURO', 'KURO', 'AKA', 'AKA'] as const;
    expect(evaluate([...b])).toEqual({ winner: null, line: null, draw: true });
  });

  it('is neither won nor drawn on an empty board', () => {
    expect(evaluate(emptyBoard())).toEqual({ winner: null, line: null, draw: false });
  });
});

describe('place', () => {
  it('will not overwrite a taken cell or play after a win', () => {
    let b = place(emptyBoard(), 0, 'AKA');
    expect(place(b, 0, 'KURO')).toBe(b);
    b = ['AKA', 'AKA', 'AKA', null, null, null, null, null, null];
    expect(place(b, 5, 'KURO')).toBe(b);
  });
});
