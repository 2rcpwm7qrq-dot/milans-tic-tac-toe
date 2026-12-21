# ISSEN 一閃 — Samurai Tic-Tac-Toe

> One cut. One victor.

A two-player tic-tac-toe duel styled like a samurai anime fight, in three colours only: paper white, ink black and blood red.

- **AKA 赤** (Player 1) strikes with a red ensō, the one-stroke Zen circle.
- **KURO 黒** (Player 2) strikes with two crossed black brush cuts.

## What happens

- Every strike lands with a micro impact frame: a black flash with speed lines, a stamp and a spray of ink.
- Three in a row: the game freezes for a beat (hit-stop), a katana crosses the whole screen along the winning line, then a burst of anime impact frames (inverted black / white / red with radial speed lines and a hard screen shake). The winning marks fall apart along the cut and the verdict slams in.
- A full board with no line gets its own screen: both blades are sheathed.
- **Scoreboard** for AKA wins, KURO wins and draws (kept in `localStorage`), plus **New Game** and **Reset Score**.
- The starting player alternates every round.
- Add `?slow=8` to the address to watch the whole cut in slow motion.
- Synthesized sound (Web Audio, no files): wood "thock" on a strike, a blade "shing", an impact boom and a gong for a draw.

## Accessibility

- Every square is a real button; arrow keys move around the grid, keys **1–9** strike (1 = top left), **N** starts a new game, **M** toggles sound.
- Status changes are announced in an `aria-live` region.
- `prefers-reduced-motion` turns off the shake and flashing impact frames, and an **IMPACT FX: CALM** switch does the same for anyone.

## Stack

React 18 + TypeScript + Vite. Win logic is a tiny pure module (`src/game.ts`) with unit tests in Vitest. All art (marks, katana, grid strokes, impact frames) is hand-made SVG and CSS. Fonts: Shojumaru, Anton and Yuji Boku (Google Fonts / Fontsource).

```bash
npm install
npm run dev     # local dev server
npm test        # logic tests
npm run build   # production build in dist/
```

Built by Milan Atmoredjo.
