# TIC TAC TOE

> Two blades. Nine squares. One cut.

A two-player tic-tac-toe duel in three colours only (paper white, ink black, blood red), set in heavy italic capitals with a minimal, annotated layout: coordinates, crop marks, a move log and small captions around the board.

- **AKA 赤** (Player 1) strikes with a red ensō brush circle.
- **KURO 黒** (Player 2) strikes with two crossed black brush cuts.

## What happens

- Every strike lands with a micro impact frame: a black flash with speed lines, a stamp and a spray of ink.
- Three in a row: the game freezes for a beat (hit-stop), a katana crosses the whole screen along the winning line, then a burst of anime impact frames (inverted black / white / red with radial speed lines and a hard shake). **The whole screen is cut in two along the blade's path**: both halves slide apart and come to rest misaligned. The winning marks fall apart along the cut and the verdict slams in.
- A full board with no line gets its own screen: both blades are sheathed.
- **Scoreboard** for AKA wins, KURO wins and draws (kept in `localStorage`), plus **New Game** and **Reset Score**. The starting player alternates every round.
- Sound: a knock or blade tick per strike, a timed draw-slash-impact clip for a win, a drum for a draw, a sheathing slide for New Game. Audio only starts after your first tap; **SOUND** in the top bar (or **M**) mutes it.
- Add `?slow=8` to the address to watch the whole cut in slow motion.

## Accessibility

- Every square is a real button; arrow keys move around the grid, keys **1–9** strike (1 = A1, top left), **N** starts a new game, **M** toggles sound.
- Status changes are announced in an `aria-live` region; the cut screen's second half is hidden from assistive tech.
- `prefers-reduced-motion` turns off the shake, flashing impact frames and the screen split, and **IMPACT FX: CALM** does the same for anyone.

## Stack

React 18 + TypeScript + Vite. Win logic is a tiny pure module (`src/game.ts`); Vitest covers all 8 winning lines, draws, New Game, scoring and keyboard play. All art (marks, katana, grid strokes, impact frames, the screen cut) is hand-made SVG and CSS. Fonts: Shojumaru, Barlow Condensed Italic and Yuji Boku.

```bash
npm install
npm run dev     # local dev server
npm test        # tests
npm run build   # production build in dist/
```

## Credits

Sound effects: twelve clips from [SFX Kit by Wyzowl](https://github.com/wyzowl/sfx-kit), CC0 1.0 (public domain, no attribution required), installed from the `@fastmotion/sfx` npm package and copied into `public/sfx/` at build time (`scripts/copy-sfx.mjs`). `src/sound.ts` layers, times, filters and level-matches them live in Web Audio (e.g. the win cue stacks a guard click, a blade whoosh, a steel hit, a heavy impact and a sub boom, timed to the hit-stop, slash and impact frames).

Built by Milan Atmoredjo.
