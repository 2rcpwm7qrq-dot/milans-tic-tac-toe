// Sound effects, layered live in Web Audio from short CC0 clips
// (SFX Kit by Wyzowl, via the @fastmotion/sfx package; copied into /sfx at build time).
// Clips are fetched in the background on load, but nothing is decoded or played
// until the first tap or key press, as browsers require.

const CLIPS = [
  'foley-wood-touch', 'click-tap-firm', 'swish-hard', 'swish-medium', 'whoosh-fast-hard',
  'mechanical-latch-light', 'cinematic-metal-big', 'impact-heavy-hard', 'boom-hit-strong',
  'cinematic-drum-big', 'foley-card-slide', 'mechanical-slider-light',
] as const;
type Clip = (typeof CLIPS)[number];

interface Layer {
  clip: Clip;
  at?: number; // seconds after the cue
  gain?: number;
  dur?: number; // cut the clip after this long (with a short fade)
  lowpass?: number;
  highpass?: number;
}
interface Cue { layers: Layer[]; gain?: number; length?: number; fadeFrom?: number }

/** The sound design: each cue is a few clips stacked and timed. */
const CUES = {
  // AKA strike: a knuckle on wood with a crisp tick
  tapAka: { gain: 0.7, layers: [{ clip: 'foley-wood-touch', gain: 2.5, dur: 0.14 }, { clip: 'click-tap-firm', at: 0.004, gain: 0.6 }] },
  // KURO strike: a thin blade flick and a tick
  tapKuro: { gain: 0.65, layers: [{ clip: 'swish-hard', gain: 0.9, dur: 0.17 }, { clip: 'click-tap-firm', at: 0.06, gain: 1.2 }] },
  // the win, timed to the screen: koiguchi click on the hit-stop, the slash on the blade,
  // steel + a heavy hit + sub boom on the impact frame
  win: {
    gain: 0.9, length: 1.9, fadeFrom: 1.3,
    layers: [
      { clip: 'mechanical-latch-light', gain: 2 },
      { clip: 'whoosh-fast-hard', at: 0.095, gain: 0.9 },
      { clip: 'swish-hard', at: 0.13, gain: 0.6 },
      { clip: 'cinematic-metal-big', at: 0.29, gain: 2.4 },
      { clip: 'impact-heavy-hard', at: 0.29, gain: 0.9 },
      { clip: 'boom-hit-strong', at: 0.29, gain: 0.8, lowpass: 180 },
    ],
  },
  // a draw: one big drum
  draw: { gain: 1, length: 1.6, fadeFrom: 1.0, layers: [{ clip: 'cinematic-drum-big', gain: 2.2 }] },
  // new game: the blade slides home and the guard clicks
  sheath: {
    gain: 0.75, length: 0.62, fadeFrom: 0.55,
    layers: [
      { clip: 'swish-medium', gain: 0.6, highpass: 900 },
      { clip: 'foley-card-slide', gain: 5.5, highpass: 500 },
      { clip: 'mechanical-slider-light', at: 0.04, gain: 2.2 },
      { clip: 'mechanical-latch-light', at: 0.38, gain: 3.2 },
    ],
  },
} satisfies Record<string, Cue>;

let ctx: AudioContext | null = null;
let out: AudioNode | null = null;
let enabled = true;
const raw: Partial<Record<Clip, Promise<ArrayBuffer>>> = {};
const buffers: Partial<Record<Clip, AudioBuffer>> = {};
let decoding: Promise<void> | null = null;

if (typeof window !== 'undefined' && /^https?:/.test(window.location.protocol) && typeof fetch === 'function') {
  for (const clip of CLIPS) {
    const p = fetch(`/sfx/${clip}.flac`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    p.catch(() => undefined);
    raw[clip] = p;
  }
}

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

/** Call from a user gesture: creates the audio graph and decodes the clips once. */
export function unlockAudio() {
  if (!enabled) return;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch {
      return;
    }
    // glue + safety limiter on the master bus
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 8;
    comp.attack.value = 0.002;
    comp.release.value = 0.16;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    comp.connect(master).connect(ctx.destination);
    out = comp;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  if (!decoding) {
    const c = ctx;
    decoding = Promise.all(
      (Object.keys(raw) as Clip[]).map(async (clip) => {
        try {
          const data = await raw[clip]!;
          buffers[clip] = await c.decodeAudioData(data.slice(0));
        } catch { /* a missing clip just stays silent */ }
      }),
    ).then(() => undefined);
  }
}

function cue(c: Cue, rate = 1, gainScale = 1) {
  if (!enabled) return;
  unlockAudio();
  if (!ctx || !out) return;
  const t0 = ctx.currentTime + 0.005;
  const bus = ctx.createGain();
  const g = (c.gain ?? 1) * gainScale;
  bus.gain.setValueAtTime(g, t0);
  if (c.length) {
    const end = t0 + c.length / rate;
    const from = t0 + (c.fadeFrom ?? c.length * 0.8) / rate;
    bus.gain.setValueAtTime(g, from);
    bus.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  bus.connect(out);
  for (const l of c.layers) {
    const b = buffers[l.clip];
    if (!b) continue;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    let node: AudioNode = src;
    if (l.lowpass || l.highpass) {
      const f = ctx.createBiquadFilter();
      f.type = l.lowpass ? 'lowpass' : 'highpass';
      f.frequency.value = (l.lowpass ?? l.highpass)!;
      node = node.connect(f);
    }
    const lg = ctx.createGain();
    const start = t0 + (l.at ?? 0) / rate;
    lg.gain.setValueAtTime(l.gain ?? 1, start);
    if (l.dur) {
      lg.gain.setValueAtTime(l.gain ?? 1, start + (l.dur * 0.75) / rate);
      lg.gain.linearRampToValueAtTime(0, start + l.dur / rate);
    }
    node.connect(lg).connect(bus);
    src.start(start);
    src.stop(start + (l.dur ?? c.length ?? b.duration) / rate + 0.05);
  }
}

const wobble = () => 0.94 + Math.random() * 0.12;

export const sfxPlace = (player: 'AKA' | 'KURO') => cue(player === 'AKA' ? CUES.tapAka : CUES.tapKuro, wobble());
export const sfxWin = (slow = 1) => cue(CUES.win, 1 / slow);
export const sfxDraw = () => cue(CUES.draw);
export const sfxSheath = () => cue(CUES.sheath);
