import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { emptyBoard, evaluate, other, place, type Board, type Outcome, type Player } from './game';
import { InkDefs, Mark } from './components/Marks';
import { Sliced } from './components/Sliced';
import { Katana } from './components/Katana';
import { setSoundEnabled, sfxDraw, sfxImpact, sfxPlace, sfxSlash } from './sound';

type Phase = 'play' | 'hitstop' | 'slash' | 'impact' | 'result';
type Frame = 'dark' | 'light' | 'red' | null;
interface Scores { AKA: number; KURO: number; DRAW: number }
interface Geo { x: number; y: number; angle: number; len: number; cellAngle: number }

const NAMES: Record<Player, { kanji: string; label: string; tag: string }> = {
  AKA: { kanji: '赤', label: 'AKA', tag: 'PLAYER 1 · RED SUN' },
  KURO: { kanji: '黒', label: 'KURO', tag: 'PLAYER 2 · BLACK CUT' },
};

const SCORE_KEY = 'issen.scores.v1';
const PREF_KEY = 'issen.prefs.v1';
const IMPACT: Frame[] = ['dark', 'light', 'dark', 'red'];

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

  const reducedMotion = useReducedMotion();
  const calm = reducedMotion || prefs.calm;

  const cells = useRef<(HTMLButtonElement | null)[]>([]);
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
    return { x: (ax + cx) / 2, y: (ay + cy) / 2, angle, len, cellAngle: angle };
  }, []);

  useLayoutEffect(() => {
    if (!outcome.line) return;
    const on = () => setGeo(measure(outcome.line));
    window.addEventListener('resize', on);
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('scroll', on);
    };
  }, [outcome.line, measure]);

  const finishWin = (o: Outcome) => {
    if (calm) {
      setGeo(measure(o.line));
      sfxSlash();
      setPhase('result');
      later(500, () => setBanner(true));
      return;
    }
    // 1. hit-stop: the world freezes for a beat
    setPhase('hitstop');
    later(110, () => {
      // 2. the blade crosses the screen along the winning line
      setGeo(measure(o.line));
      setPhase('slash');
      sfxSlash();
    });
    later(110 + 190, () => {
      // 3. impact frames
      setPhase('impact');
      sfxImpact();
      IMPACT.forEach((f, k) => later(k * 85, () => setFrame(f)));
      later(IMPACT.length * 85, () => {
        setFrame(null);
        // 4. the cut marks fall apart, then the verdict
        setPhase('result');
      });
    });
    later(110 + 190 + IMPACT.length * 85 + 650, () => setBanner(true));
  };

  const strike = (i: number) => {
    if (phase !== 'play' || board[i]) return;
    const next = place(board, i, turn);
    if (next === board) return;
    setBoard(next);
    setHit({ i, n: Date.now() });
    sfxPlace(turn === 'AKA' ? 1 : 0.8);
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
    const nextStarter = other(starter);
    setStarter(nextStarter);
    setTurn(nextStarter);
    setBoard(emptyBoard());
    setOutcome({ winner: null, line: null, draw: false });
    setPhase('play');
    setFrame(null);
    setBanner(false);
    setGeo(null);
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
    ? `${NAMES[winner].label} WINS THE DUEL`
    : outcome.draw
      ? 'DRAW · BLADES SHEATHED'
      : `${NAMES[turn].label} — STRIKE`;

  const stageClass = [
    'stage',
    phase === 'hitstop' ? 'is-hitstop' : '',
    phase === 'impact' && !calm ? 'is-shaking' : '',
    frame ? `frame-${frame}` : '',
  ].join(' ');

  const showSlash = geo && (phase === 'slash' || phase === 'impact' || phase === 'result') && winner;

  return (
    <div className={`app turn-${turn.toLowerCase()} ${calm ? 'calm' : ''}`}>
      <InkDefs />
      <div className="grain" aria-hidden="true" />
      <div className="watermark" aria-hidden="true">斬</div>
      <div className="vertical left" aria-hidden="true">一閃 · 三目並べ · 武士道</div>
      <div className="vertical right" aria-hidden="true">ONE CUT · ONE VICTOR</div>

      <main className={stageClass}>
        <header className="title">
          <div className="sun-disc" aria-hidden="true" />
          <h1 className="visually-hidden">Issen — Samurai Tic-Tac-Toe</h1>
          <Sliced text="ISSEN" className="logo" shift={0.11} tilt={14} />
          <p className="subtitle">
            <span className="kanji">一閃</span>
            <span>SAMURAI TIC · TAC · TOE</span>
          </p>
        </header>

        <section className="scores" aria-label="Scoreboard">
          {(['AKA', 'DRAW', 'KURO'] as const).map((k) => {
            const isPlayer = k !== 'DRAW';
            const active = isPlayer && phase === 'play' && turn === k;
            const won = isPlayer && winner === k;
            return (
              <div key={k} className={`plaque ${k.toLowerCase()} ${active ? 'active' : ''} ${won ? 'won' : ''}`}>
                <div className="plaque-head">
                  {isPlayer ? (
                    <span className="plaque-mark"><Mark player={k} animate={false} /></span>
                  ) : (
                    <span className="plaque-kanji" aria-hidden="true">分</span>
                  )}
                  <span className="plaque-name">{isPlayer ? NAMES[k].label : 'DRAWS'}</span>
                </div>
                <span className="plaque-score" data-testid={`score-${k.toLowerCase()}`}>{scores[k]}</span>
                <span className="plaque-tag">{isPlayer ? NAMES[k].tag : 'NO VICTOR'}</span>
              </div>
            );
          })}
        </section>

        <p className={`status ${winner ? 'won' : ''} ${outcome.draw ? 'drawn' : ''}`} role="status" aria-live="polite" data-testid="status">
          <span className="status-round">ROUND {String(round).padStart(2, '0')}</span>
          <span className="status-text" key={status}>{status}</span>
        </p>

        <div className={`board-wrap ${winner && phase === 'result' ? 'is-cut' : ''}`}>
          <div className="board" role="grid" aria-label="Board, 3 by 3">
            {[0, 1, 2].map((r) => (
              <div role="row" key={r} className="row">
                {[0, 1, 2].map((c) => {
                  const i = r * 3 + c;
                  const v = board[i];
                  const inLine = !!outcome.line?.includes(i);
                  const cut = inLine && winner && phase === 'result';
                  const struck = hit?.i === i;
                  return (
                    <div role="gridcell" key={c} className="gridcell">
                      <button
                        ref={(el) => (cells.current[i] = el)}
                        className={`cell ${v ? 'taken' : ''} ${inLine ? 'in-line' : ''} ${cut ? 'cut' : ''}`}
                        data-testid={`cell-${i}`}
                        data-mark={v ?? ''}
                        aria-label={`Row ${r + 1}, column ${c + 1}: ${v ? NAMES[v].label : 'empty'}`}
                        aria-disabled={!!v || phase !== 'play'}
                        tabIndex={i === 4 ? 0 : -1}
                        onClick={() => strike(i)}
                        onKeyDown={(e) => onCellKey(e, i)}
                        style={{ '--cut': `${geo?.cellAngle ?? 0}deg` } as CSSProperties}
                      >
                        <span className="cell-num" aria-hidden="true">{i + 1}</span>
                        {v && !cut && <Mark player={v} key={`${round}-${i}`} />}
                        {v && cut && (
                          <span className="halves" aria-hidden="true">
                            <span className="half one"><span className="unrot"><Mark player={v} animate={false} /></span></span>
                            <span className="half two"><span className="unrot"><Mark player={v} animate={false} /></span></span>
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

        <div className="controls">
          <button className="btn primary" onClick={newGame} data-testid="new-game">
            <span className="btn-kanji" aria-hidden="true">新</span> NEW GAME
          </button>
          <button className="btn ghost" onClick={resetScores} data-testid="reset-score">RESET SCORE</button>
        </div>

        <footer className="foot">
          <button className="toggle" onClick={() => setPrefs((p) => ({ ...p, sound: !p.sound }))} aria-pressed={prefs.sound}>
            SOUND {prefs.sound ? 'ON' : 'OFF'}
          </button>
          <button
            className="toggle"
            onClick={() => setPrefs((p) => ({ ...p, calm: !p.calm }))}
            aria-pressed={!calm}
            disabled={reducedMotion}
            title={reducedMotion ? 'Your system asks for reduced motion' : 'Turn the flashing impact frames on or off'}
          >
            IMPACT FX {calm ? 'CALM' : 'FULL'}
          </button>
          <span className="keys">1–9 STRIKE · N NEW GAME · M SOUND</span>
        </footer>
      </main>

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
            <div className="banner-kanji" aria-hidden="true">{winner ? '勝' : '引分'}</div>
            {winner ? (
              <>
                <p className="banner-pre">THE DUEL IS DECIDED</p>
                <div className="banner-mark"><Mark player={winner} animate={false} /></div>
                <h2 id="verdict" className="verdict">
                  <Sliced text={NAMES[winner].label} className="verdict-name" shift={0.07} tilt={10} />
                  <span className="verdict-word">WINS</span>
                </h2>
                <p className="banner-sub">ONE CUT. ONE VICTOR. {NAMES[winner].kanji}</p>
              </>
            ) : (
              <>
                <p className="banner-pre">NO BLOOD SPILLED</p>
                <div className="sheathed" aria-hidden="true">
                  <span className="sheath a" />
                  <span className="sheath b" />
                </div>
                <h2 id="verdict" className="verdict">
                  <Sliced text="DRAW" className="verdict-name" shift={0.05} tilt={6} />
                </h2>
                <p className="banner-sub">BLADES SHEATHED. HONOUR INTACT.</p>
              </>
            )}
            <div className="banner-actions">
              <button ref={newGameBtn} className="btn primary" onClick={newGame} data-testid="banner-new-game">
                <span className="btn-kanji" aria-hidden="true">新</span> NEW GAME
              </button>
              <button className="btn ghost" onClick={() => setBanner(false)}>VIEW BOARD</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
