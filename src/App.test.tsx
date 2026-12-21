import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { LINES } from './game';

const cell = (i: number) => screen.getByTestId(`cell-${i}`);
const status = () => screen.getByTestId('status').textContent ?? '';
const score = (k: 'aka' | 'kuro' | 'draw') => screen.getByTestId(`score-${k}`).textContent;
const play = (...cells: number[]) => cells.forEach((i) => fireEvent.click(cell(i)));
const settle = () => act(() => { vi.advanceTimersByTime(3000); });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  render(<App />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('tic-tac-toe', () => {
  it('lets two players take turns and ignores taken squares', () => {
    expect(status()).toContain('AKA');
    play(0);
    expect(cell(0).dataset.mark).toBe('AKA');
    expect(status()).toContain('KURO');
    play(0); // taken: nothing happens
    expect(cell(0).dataset.mark).toBe('AKA');
    expect(status()).toContain('KURO');
    play(4);
    expect(cell(4).dataset.mark).toBe('KURO');
    expect(status()).toContain('AKA');
  });

  it('detects every winning line, shows the winner and counts it', () => {
    let akaWins = 0;
    for (const line of LINES) {
      // AKA takes the line; KURO plays two squares off the line
      const spare = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !line.includes(i));
      const starter = status().includes('AKA') ? 'AKA' : 'KURO';
      const seq = starter === 'AKA'
        ? [line[0], spare[0], line[1], spare[1], line[2]]
        : [spare[3], line[0], spare[0], line[1], spare[1], line[2]];
      play(...seq);
      settle();
      const winner = 'AKA';
      expect(status()).toContain(`${winner} WINS`);
      expect(screen.getByTestId('banner').textContent).toContain('WINS');
      akaWins++;
      expect(score('aka')).toBe(String(akaWins).padStart(2, '0'));
      // no more moves after a win
      const empty = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((i) => !cell(i).dataset.mark);
      if (empty !== undefined) { play(empty); expect(cell(empty).dataset.mark).toBe(''); }
      fireEvent.click(screen.getByTestId('banner-new-game'));
      expect([0, 1, 2, 3, 4, 5, 6, 7, 8].every((i) => cell(i).dataset.mark === '')).toBe(true);
    }
  });

  it('shows a draw and counts it', () => {
    // A K A / A K K / K A A
    play(0, 1, 2, 4, 3, 5, 7, 6, 8);
    settle();
    expect(status()).toContain('DRAW');
    expect(screen.getByTestId('banner').textContent).toContain('DRAW');
    expect(score('draw')).toBe('01');
    expect(score('aka')).toBe('00');
    expect(score('kuro')).toBe('00');
  });

  it('New Game clears the board, keeps the score and alternates the opener', () => {
    play(0, 3, 1, 4, 2);
    settle();
    expect(score('aka')).toBe('01');
    fireEvent.click(screen.getByTestId('new-game'));
    expect(screen.queryByTestId('banner')).toBeNull();
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].every((i) => cell(i).dataset.mark === '')).toBe(true);
    expect(score('aka')).toBe('01');
    expect(status()).toContain('KURO');
    play(4);
    expect(cell(4).dataset.mark).toBe('KURO');
  });

  it('KURO can win and Reset Score zeroes the board of honour', () => {
    play(0, 3, 1, 4, 8, 5);
    settle();
    expect(status()).toContain('KURO WINS');
    expect(score('kuro')).toBe('01');
    fireEvent.click(screen.getByTestId('reset-score'));
    expect(score('kuro')).toBe('00');
  });

  it('plays from the keyboard: 1-9 strike, N new game', () => {
    fireEvent.keyDown(window, { key: '5' });
    expect(cell(4).dataset.mark).toBe('AKA');
    fireEvent.keyDown(window, { key: 'n' });
    expect(cell(4).dataset.mark).toBe('');
  });
});
