import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { emptyBoard, evaluate, other, place, type Board, type Outcome, type Player } from './game';
import { Mark } from './components/Marks';
import { GRID_H, GRID_V } from './ink';

const GRID_STYLE = { '--grid-v': `url("${GRID_V}")`, '--grid-h': `url("${GRID_H}")` } as CSSProperties;
import { Sliced } from './components/Sliced';
import { Katana } from './components/Katana';
import { setSoundEnabled, sfxDraw, sfxPlace, sfxSheath, sfxWin, unlockAudio } from './sound';

type Phase = 'play' | 'hitstop' | 'slash' | 'impact' | 'result';
type Frame = 'dark' | 'light' | 'red' | null;
interface Scores { AKA: number; KURO: number; DRAW: number }
interface Geo { x: number; y: number; angle: number; len: number }
interface Split { a: string; b: string; ta: string; tb: string; origin: string }
interface Move { p: Player; i: number }

const NAMES: Record<Player, { kanji: string; label: string; tag: string }> = {
  AKA: { kanji: '赤', label: 'AKA', tag: 'P1 · RED' },
  KURO: { kanji: '黒', label: 'KURO', tag: 'P2 · BLACK' },
};

const SCORE_KEY = 'ttt.scores.v1';
const PREF_KEY = 'ttt.prefs.v1';
const IMPACT: Frame[] = ['dark', 'light', 'dark', 'red'];
const COLS = 'ABC';
const coord = (i: number) => `${COLS[i % 3]}${Math.floor(i / 3) + 1}`;
const pad = (n: number) => String(n).padStart(2, '0');

/** ?slow=8 plays every effect 8x slower, to admire the cut frame by frame. */
const SLOW = Math.min(20, Math.max(1, Number(new URLSearchParams(window.location.search).get('slow')) || 1));
if (SLOW > 1 && typeof document.getAnimations === 'function') {
  const tick = () => {
    document.getAnimations().forEach((a) => { if (a.playbackRate !== 1 / SLOW) a.playbackRate = 1 / SLOW; });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const loadScores = (): Scores => {
  try {
    const s = JSON.parse(localStorage.getItem(SCORE_KEY) || '');
    if (typeof s.AKA === 'number' && typeof s.KURO === 'number' && typeof s.DRAW === 'number') return s;
  } catch { /* first visit */ }
  return { AKA: 0, KURO: 0, DRAW: 0 };
};

const loadPrefs = (): { sound: boolean; calm: boolean } => {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '');
    return { sound: p.sound !== false, calm: p.calm === true };
  } catch {
    return { sound: true, calm: false };
  }
};

const useReducedMotion = () => {
  const q = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => window.matchMedia?.(q).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
};

/**
 * Two half-planes on either side of the blade line, in the stage's own coordinates,
 * plus where each half ends up: pushed apart along the cut, nudged off the line, tilted.
 */
function splitAlong(geo: Geo, box: DOMRect): Split {
  const px = geo.x - box.left;
  const py = geo.y - box.top;
  const r = (geo.angle * Math.PI) / 180;
  const dx = Math.cos(r), dy = Math.sin(r);
  const nx = -dy, ny = dx;
  const L = 5000;
  const pt = (x: number, y: number) => `${(px + x).toFixed(1)}px ${(py + y).toFixed(1)}px`;
  const half = (s: number) =>
    `polygon(${pt(-dx * L, -dy * L)}, ${pt(dx * L, dy * L)}, ${pt(dx * L + s * nx * L, dy * L + s * ny * L)}, ${pt(-dx * L + s * nx * L, -dy * L + s * ny * L)})`;
  const move = (along: number, off: number, rot: number) =>
    `translate(${(dx * along + nx * off).toFixed(1)}px, ${(dy * along + ny * off).toFixed(1)}px) rotate(${rot}deg)`;
  return {
    a: half(-1),
    b: half(1),
    ta: move(-22, -7, -1.1),
    tb: move(16, 9, 0.8),
    origin: `${px.toFixed(1)}px ${py.toFixed(1)}px`,
  };
}

export default function App() {
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [starter, setStarter] = useState<Player>('AKA');
  const [turn, setTurn] = useState<Player>('AKA');
  const [phase, setPhase] = useState<Phase>('play');
  const [frame, setFrame] = useState<Frame>(null);
  const [outcome, setOutcome] = useState<Outcome>({ winner: null, line: null, draw: false });
  const [scores, setScores] = useState<Scores>(loadScores);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [hit, setHit] = useState<{ i: number; n: number } | null>(null);
  const [banner, setBanner] = useState(false);
  const [round, setRound] = useState(1);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [split, setSplit] = useState<Split | null>(null);
  const [moves, setMoves] = useState<Move[]>([]);

  const reducedMotion = useReducedMotion();
  const calm = reducedMotion || prefs.calm;

  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const wrap = useRef<HTMLDivElement | null>(null);
  const timers = useRef<number[]>([]);
  const newGameBtn = useRef<HTMLButtonElement | null>(null);

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms * SLOW));
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => localStorage.setItem(SCORE_KEY, JSON.stringify(scores)), [scores]);
  useEffect(() => {
    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    setSoundEnabled(prefs.sound);
  }, [prefs]);

  /** Where the winning line runs on screen, so the blade can follow it. */
  const measure = useCallback((line: Outcome['line']): Geo | null => {
    if (!line) return null;
    const a = cells.current[line[0]]?.getBoundingClientRect();
    const c = cells.current[line[2]]?.getBoundingClientRect();
    if (!a || !c) return null;
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    const angle = (Math.atan2(cy - ay, cx - ax) * 180) / Math.PI;
    const len = Math.hypot(window.innerWidth, window.innerHeight) * 2.2;
    return { x: (ax + cx) / 2, y: (ay + cy) / 2, angle, len };
  }, []);

  // Keep the blade line on the board if the window changes size after a win.
  useLayoutEffect(() => {
    if (!outcome.line) return;
    const on = () => {
      const g = measure(outcome.line);
      setGeo(g);
      setSplit((s) => (s && g && wrap.current ? splitAlong(g, wrap.current.getBoundingClientRect()) : s));
    };
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [outcome.line, measure]);

  const cutScreen = (g: Geo | null) => {
    if (g && wrap.current) setSplit(splitAlong(g, wrap.current.getBoundingClientRect()));
  };

  const finishWin = (o: Outcome) => {
    if (calm) {
      setGeo(measure(o.line));
      sfxWin();
      setPhase('result');
      later(500, () => setBanner(true));
      return;
    }
    // 1. hit-stop: the world freezes for a beat (the sound clip is timed to this whole sequence)
    sfxWin(SLOW);
    setPhase('hitstop');
    let g: Geo | null = null;
    later(110, () => {
      // 2. the blade crosses the screen along the winning line
      g = measure(o.line);
      setGeo(g);
      setPhase('slash');
    });
    later(110 + 190, () => {
      // 3. the screen falls apart along the cut, under a burst of impact frames
      cutScreen(g);
      setPhase('impact');
      IMPACT.forEach((f, k) => later(k * 85, () => setFrame(f)));
      later(IMPACT.length * 85, () => {
        setFrame(null);
        setPhase('result');
      });
    });
    later(110 + 190 + IMPACT.length * 85 + 750, () => setBanner(true));
  };

  const strike = (i: number) => {
    if (phase !== 'play' || board[i]) return;
    const next = place(board, i, turn);
    if (next === board) return;
    setBoard(next);
    setMoves((m) => [...m, { p: turn, i }]);
    setHit({ i, n: Date.now() });
    sfxPlace(turn);
    const o = evaluate(next);
    if (o.winner) {
      setOutcome(o);
      setScores((s) => ({ ...s, [o.winner as Player]: s[o.winner as Player] + 1 }));
      finishWin(o);
    } else if (o.draw) {
      setOutcome(o);
      setScores((s) => ({ ...s, DRAW: s.DRAW + 1 }));
      setPhase('result');
      later(calm ? 300 : 450, () => {
        sfxDraw();
        setBanner(true);
      });
    } else {
      setTurn(other(turn));
    }
  };

  const newGame = () => {
    clearTimers();
    if (moves.length) sfxSheath();
    const nextStarter = other(starter);
    setStarter(nextStarter);
    setTurn(nextStarter);
    setBoard(emptyBoard());
    setMoves([]);
    setOutcome({ winner: null, line: null, draw: false });
    setPhase('play');
    setFrame(null);
    setBanner(false);
    setGeo(null);
    setSplit(null);
    setHit(null);
    setRound((r) => r + 1);
    requestAnimationFrame(() => cells.current[4]?.focus({ preventScroll: true }));
  };

  const resetScores = () => setScores({ AKA: 0, KURO: 0, DRAW: 0 });

  useEffect(() => {
    if (banner) newGameBtn.current?.focus({ preventScroll: true });
  }, [banner]);

  // Global keys: N new game, M sound, 1-9 strike (phone-keypad order, 1 = top left).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); newGame(); }
      else if (e.key === 'm' || e.key === 'M') setPrefs((p) => ({ ...p, sound: !p.sound }));
      else if (e.key === 'Escape' && banner) setBanner(false);
      else if (/^[1-9]$/.test(e.key)) strike(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onCellKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const r = Math.floor(i / 3), c = i % 3;
    const move: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const d = move[e.key];
    if (!d) return;
    e.preventDefault();
    const nr = (r + d[0] + 3) % 3, nc = (c + d[1] + 3) % 3;
    cells.current[nr * 3 + nc]?.focus();
  };

  const winner = outcome.winner;
  const status = winner
    ? `${NAMES[winner].label} WINS — ONE CUT`
    : outcome.draw
      ? 'DRAW — BLADES SHEATHED'
      : `${NAMES[turn].label} TO STRIKE`;
  const last = moves[moves.length - 1];
  const showSlash = geo && (phase === 'slash' || phase === 'impact' || phase === 'result') && winner;
  const cutAngle = geo?.angle ?? 0;

  const wrapClass = [
    'stage-wrap',
    phase === 'hitstop' ? 'is-hitstop' : '',
    phase === 'impact' && !calm ? 'is-shaking' : '',
    frame ? `frame-${frame}` : '',
    phase === 'hitstop' || phase === 'slash' || phase === 'impact' ? 'fx' : '',
  ].join(' ');

  /** The whole page. Drawn twice after a win: once per half of the cut screen. */
  const stage = (ghost: boolean) => {
    const tid = (id: string) => (ghost ? undefined : id);
    return (
      <>
        <header className="topbar micro">
          <span>Nº {pad(round)} <b className="kanji">三目並べ</b></span>
          <span className="dot" aria-hidden="true" />
          <button className="toggle sound" onClick={() => setPrefs((p) => ({ ...p, sound: !p.sound }))} aria-pressed={prefs.sound} tabIndex={ghost ? -1 : undefined} title="Sound (M)">
            <i className={`bars ${prefs.sound ? 'on' : ''}`} aria-hidden="true"><b /><b /><b /></i>
            SOUND {prefs.sound ? 'ON' : 'OFF'}
          </button>
        </header>

        <div className="title">
          {!ghost && <h1 className="visually-hidden">Tic Tac Toe</h1>}
          <Sliced text="TIC TAC TOE" className="logo" shift={0.09} tilt={13} />
          <p className="caption micro">
            <span>TWO BLADES</span><i aria-hidden="true">/</i><span>NINE SQUARES</span><i aria-hidden="true">/</i><span>ONE CUT</span>
          </p>
        </div>

        <section className="scores" aria-label={ghost ? undefined : 'Scoreboard'}>
          {(['AKA', 'DRAW', 'KURO'] as const).map((k) => {
            const isPlayer = k !== 'DRAW';
            const active = isPlayer && phase === 'play' && turn === k;
            const won = isPlayer && winner === k;
            return (
              <div key={k} className={`score ${k.toLowerCase()} ${active ? 'active' : ''} ${won ? 'won' : ''}`}>
                <span className="score-label">
                  {isPlayer ? <span className="score-mark"><Mark player={k} animate={false} /></span> : <b className="kanji">分</b>}
                  {isPlayer ? `${NAMES[k].label} ${NAMES[k].kanji}` : 'DRAWS'}
                </span>
                <span className="score-num" data-testid={tid(`score-${k.toLowerCase()}`)}>{pad(scores[k])}</span>
                <span className="micro">{isPlayer ? NAMES[k].tag : 'NO VICTOR'}</span>
              </div>
            );
          })}
        </section>

        <p className={`status ${winner ? 'won' : ''}`} role={ghost ? undefined : 'status'} aria-live={ghost ? undefined : 'polite'} data-testid={tid('status')}>
          <span className="status-text" key={status}>{status}</span>
          <span className="micro status-meta">MOVE {pad(moves.length)}/09{last ? ` · LAST ${coord(last.i)}` : ''}</span>
        </p>

        <div className={`board-frame ${winner && phase === 'result' ? 'is-cut' : ''}`}>
          <div className="axis cols micro" aria-hidden="true">{[...COLS].map((c) => <span key={c}>{c}</span>)}</div>
          <div className="axis rows micro" aria-hidden="true">{[1, 2, 3].map((r) => <span key={r}>{r}</span>)}</div>
          <span className="crop tl" aria-hidden="true" /><span className="crop tr" aria-hidden="true" />
          <span className="crop bl" aria-hidden="true" /><span className="crop br" aria-hidden="true" />
          <div className="board-wrap" style={GRID_STYLE}>
            <div className="board" role={ghost ? undefined : 'grid'} aria-label={ghost ? undefined : 'Board, 3 by 3'}>
              {[0, 1, 2].map((r) => (
                <div role={ghost ? undefined : 'row'} key={r} className="row">
                  {[0, 1, 2].map((c) => {
                    const i = r * 3 + c;
                    const v = board[i];
                    const inLine = !!outcome.line?.includes(i);
                    const cut = inLine && winner && phase === 'result';
                    const struck = hit?.i === i;
                    return (
                      <div role={ghost ? undefined : 'gridcell'} key={c} className="gridcell">
                        <button
                          ref={ghost ? undefined : (el) => (cells.current[i] = el)}
                          className={`cell ${v ? 'taken' : ''} ${inLine ? 'in-line' : ''} ${cut ? 'cut' : ''}`}
                          data-testid={tid(`cell-${i}`)}
                          data-mark={v ?? ''}
                          aria-label={`${coord(i)}: ${v ? NAMES[v].label : 'empty'}`}
                          aria-disabled={!!v || phase !== 'play'}
                          tabIndex={ghost ? -1 : i === 4 ? 0 : -1}
                          onClick={() => strike(i)}
                          onKeyDown={(e) => onCellKey(e, i)}
                          style={{ '--cut': `${cutAngle}deg` } as CSSProperties}
                        >
                          <span className="cell-id" aria-hidden="true">{coord(i)}</span>
                          {v && !cut && <Mark player={v} key={`${round}-${i}`} />}
                          {v && cut && (
                            <span className="halves" aria-hidden="true">
                              <span className="half-mark one"><span className="unrot"><Mark player={v} animate={false} /></span></span>
                              <span className="half-mark two"><span className="unrot"><Mark player={v} animate={false} /></span></span>
                            </span>
                          )}
                          {struck && !calm && (
                            <span className="splat" key={hit.n} aria-hidden="true">
                              {Array.from({ length: 7 }, (_, k) => (
                                <i key={k} style={{ '--r': `${(k * 360) / 7 + (hit.n % 40)}deg`, '--d': `${34 + ((hit.n >> k) % 24)}px` } as CSSProperties} />
                              ))}
                            </span>
                          )}
                          {struck && !calm && <span className="flash" key={`f${hit.n}`} aria-hidden="true" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="board-notes micro" aria-hidden="true">
            <span>FIG. 01 — THE FIELD, 3 × 3</span>
            <span>8 LINES TO WIN</span>
          </div>
        </div>

        <ol className="log micro" aria-label={ghost ? undefined : 'Moves'}>
          <li className="log-head">LOG</li>
          {moves.length === 0 && <li className="log-empty">— AWAITING FIRST STRIKE</li>}
          {moves.map((m, k) => (
            <li key={k} className={m.p.toLowerCase()}>{pad(k + 1)} {m.p} {coord(m.i)}</li>
          ))}
        </ol>

        <div className="controls">
          <button className="btn primary" onClick={newGame} data-testid={tid('new-game')} tabIndex={ghost ? -1 : undefined}>
            <b className="kanji" aria-hidden="true">新</b> NEW GAME
          </button>
          <button className="btn ghost-btn" onClick={resetScores} data-testid={tid('reset-score')} tabIndex={ghost ? -1 : undefined}>RESET SCORE</button>
        </div>

        <footer className="foot micro">
          <button
            className="toggle"
            onClick={() => setPrefs((p) => ({ ...p, calm: !p.calm }))}
            aria-pressed={!calm}
            disabled={reducedMotion}
            tabIndex={ghost ? -1 : undefined}
            title={reducedMotion ? 'Your system asks for reduced motion' : 'Turn the flashing impact frames on or off'}
          >
            IMPACT FX {calm ? 'CALM' : 'FULL'}
          </button>
          <span className="keys">KEYS 1–9 · N · M</span>
          <span className="coords">35.0116°N · 135.7681°E</span>
          <span className="credit">SFX CC0 · © 2026 MILAN ATMOREDJO — V2</span>
        </footer>
      </>
    );
  };

  // The page itself only changes with the game state. The win's own beats (blade, impact
  // frames, the split) re-render nothing inside it, which keeps those frames cheap on phones.
  const playing = phase === 'play';
  const resulted = phase === 'result';
  const stageDeps = [board, turn, playing, resulted, outcome, hit, resulted ? cutAngle : 0, calm, prefs, scores, round, moves, starter];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mainStage = useMemo(() => stage(false), stageDeps);
  // The second copy for the cut is built during the hit-stop freeze, before it is shown.
  const ghostReady = Boolean(winner) && !calm && !playing;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ghostStage = useMemo(() => (ghostReady ? stage(true) : null), [ghostReady, ...stageDeps]);

  return (
    <div className={`app turn-${turn.toLowerCase()} ${calm ? 'calm' : ''}`}>
      <div className="grain" aria-hidden="true" />
      <div className="rule left" aria-hidden="true"><span className="kanji">三目並べ</span><span className="micro">— 01</span></div>
      <div className="rule right micro" aria-hidden="true">ONE CUT · ONE VICTOR · FIG. 01</div>

      <div className={wrapClass} ref={wrap}>
        <main
          className={`stage ${split ? 'cut-half half-a' : ''}`}
          style={split ? ({ clipPath: split.a, '--t': split.ta, transformOrigin: split.origin } as CSSProperties) : undefined}
        >
          {mainStage}
        </main>
        {ghostStage && (
          <div
            className={`stage ghost ${split ? 'cut-half half-b' : 'ghost-wait'}`}
            aria-hidden="true"
            style={split ? ({ clipPath: split.b, '--t': split.tb, transformOrigin: split.origin } as CSSProperties) : undefined}
          >
            {ghostStage}
          </div>
        )}
      </div>

      {/* The win: a katana crosses the whole screen along the winning line */}
      {showSlash && (
        <div
          className={`slash ${phase}`}
          style={{ left: geo.x, top: geo.y, '--angle': `${geo.angle}deg`, '--len': `${geo.len}px` } as CSSProperties}
          aria-hidden="true"
        >
          <div className="slash-rot">
            {phase === 'slash' && (
              <div className="blade-run">
                <div className="trail" />
                <Katana />
              </div>
            )}
            <div className="cut-line" />
          </div>
        </div>
      )}

      {frame && (
        <div
          className={`impact impact-${frame}`}
          style={geo ? ({ '--ox': `${geo.x}px`, '--oy': `${geo.y}px`, '--angle': `${geo.angle}deg` } as CSSProperties) : undefined}
          aria-hidden="true"
        >
          <div className="speed" />
          <div className="impact-band" />
          {frame === 'red' && <div className="impact-word">斬</div>}
        </div>
      )}

      {banner && (
        <div className="banner-scrim" onClick={(e) => e.target === e.currentTarget && setBanner(false)}>
          <section
            className={`banner ${winner ? `win ${winner.toLowerCase()}` : 'draw'}`}
            role="dialog"
            aria-modal="false"
            aria-labelledby="verdict"
            data-testid="banner"
          >
            <div className="banner-top micro" aria-hidden="true">
              <span>ROUND {pad(round)}</span>
              <span>{moves.length} MOVES</span>
              <span>{winner && outcome.line ? `LINE ${outcome.line.map(coord).join('–')}` : 'BOARD FULL'}</span>
            </div>
            <div className="banner-kanji" aria-hidden="true">{winner ? '勝' : '引分'}</div>
            {winner ? (
              <>
                <div className="banner-mark"><Mark player={winner} animate={false} /></div>
                <h2 id="verdict" className="verdict">
                  <Sliced text={NAMES[winner].label} className="verdict-name" shift={0.08} tilt={11} />
                  <span className="verdict-word">WINS</span>
                </h2>
                <p className="banner-sub micro">THE DUEL IS DECIDED · {NAMES[winner].kanji}</p>
              </>
            ) : (
              <>
                <div className="sheathed" aria-hidden="true">
                  <span className="sheath a" />
                  <span className="sheath b" />
                </div>
                <h2 id="verdict" className="verdict">
                  <Sliced text="DRAW" className="verdict-name" shift={0.05} tilt={6} />
                </h2>
                <p className="banner-sub micro">BLADES SHEATHED · NO BLOOD SPILLED</p>
              </>
            )}
            <div className="banner-actions">
              <button ref={newGameBtn} className="btn primary" onClick={newGame} data-testid="banner-new-game">
                <b className="kanji" aria-hidden="true">新</b> NEW GAME
              </button>
              <button className="btn ghost-btn" onClick={() => setBanner(false)}>VIEW BOARD</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
