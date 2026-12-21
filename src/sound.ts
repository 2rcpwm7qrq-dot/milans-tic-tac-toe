// Sound effects: short CC0 clips (SFX Kit by Wyzowl), mixed and trimmed for this game.
// The files are fetched as soon as the page loads, but nothing is decoded or played
// until the first tap or key press, as browsers require.
const FILES = {
  tapa: '/sfx/tapa.mp3', // AKA strike: knuckle on wood
  tapk: '/sfx/tapk.mp3', // KURO strike: blade tick
  win: '/sfx/win.mp3', // koiguchi click, slash whoosh, steel + heavy hit, timed to the win sequence
  draw: '/sfx/draw.mp3', // big drum
  sheath: '/sfx/sheath.mp3', // blade slides home, tsuba click
} as const;
type Name = keyof typeof FILES;

let ctx: AudioContext | null = null;
let enabled = true;
const raw: Partial<Record<Name, Promise<ArrayBuffer>>> = {};
const buffers: Partial<Record<Name, AudioBuffer>> = {};
let decoding: Promise<void> | null = null;

if (typeof window !== 'undefined' && /^https?:/.test(window.location.protocol) && typeof fetch === 'function') {
  for (const [name, url] of Object.entries(FILES) as [Name, string][]) {
    raw[name] = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)));
    raw[name]!.catch(() => undefined);
  }
}

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

/** Call from a user gesture: creates the audio context and decodes the clips once. */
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
  }
  if (ctx.state === 'suspended') void ctx.resume();
  if (!decoding) {
    const c = ctx;
    decoding = Promise.all(
      (Object.keys(raw) as Name[]).map(async (name) => {
        try {
          const data = await raw[name]!;
          buffers[name] = await c.decodeAudioData(data.slice(0));
        } catch { /* a missing clip just stays silent */ }
      }),
    ).then(() => undefined);
  }
}

function play(name: Name, gain = 1, rate = 1) {
  if (!enabled) return;
  unlockAudio();
  const b = buffers[name];
  if (!ctx || !b) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(ctx.destination);
  src.start();
}

const wobble = () => 0.94 + Math.random() * 0.12;

export const sfxPlace = (player: 'AKA' | 'KURO') => play(player === 'AKA' ? 'tapa' : 'tapk', 0.75, wobble());
export const sfxWin = (slow = 1) => play('win', 1, 1 / slow);
export const sfxDraw = () => play('draw', 0.85);
export const sfxSheath = () => play('sheath', 0.7);
