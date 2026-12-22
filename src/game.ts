/** Tic Tac Toe rules: the board, the eight winning lines, and who won. AKA is player 1 (red), KURO is player 2 (black). */
export type Player = 'AKA' | 'KURO';
export type Cell = Player | null;
export type Board = Cell[];

export const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],            // diagonals
];

export interface Outcome {
  winner: Player | null;
  line: readonly [number, number, number] | null;
  draw: boolean;
}

export const emptyBoard = (): Board => Array<Cell>(9).fill(null);

export function evaluate(board: Board): Outcome {
  for (const line of LINES) {
    const [a, b, c] = line;
    const v = board[a];
    if (v && v === board[b] && v === board[c]) return { winner: v, line, draw: false };
  }
  return { winner: null, line: null, draw: board.every(Boolean) };
}

export const other = (p: Player): Player => (p === 'AKA' ? 'KURO' : 'AKA');

export function place(board: Board, index: number, player: Player): Board {
  if (board[index] || evaluate(board).winner) return board;
  const next = board.slice();
  next[index] = player;
  return next;
}
