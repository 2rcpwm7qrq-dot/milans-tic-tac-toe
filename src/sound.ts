// Tiny synthesized sound kit (Web Audio). No audio files, nothing loads until the first strike.
let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
};

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noise(c: AudioContext, seconds: number): AudioBufferSourceNode {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

function env(c: AudioContext, peak: number, attack: number, decay: number, at = c.currentTime): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(c.destination);
  return g;
}

/** Short wooden "thock" for placing a mark. */
export function sfxPlace(pitch = 1) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(220 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(70 * pitch, t + 0.12);
  o.connect(env(c, 0.5, 0.004, 0.16, t));
  const n = noise(c, 0.08);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1800 * pitch;
  n.connect(f).connect(env(c, 0.25, 0.002, 0.05, t));
  o.start(t);
  o.stop(t + 0.2);
  n.start(t);
}

/** Metallic blade "shing" with an airy sweep. */
export function sfxSlash() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const n = noise(c, 0.35);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(600, t);
  f.frequency.exponentialRampToValueAtTime(9000, t + 0.18);
  n.connect(f).connect(env(c, 0.55, 0.01, 0.22, t));
  n.start(t);
  for (const [freq, gain] of [[2637, 0.12], [3951, 0.08], [5274, 0.05]] as const) {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(env(c, gain, 0.005, 0.9, t + 0.05));
    o.start(t + 0.05);
    o.stop(t + 1);
  }
}

/** Heavy impact boom for the impact frame. */
export function sfxImpact() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.5);
  o.connect(env(c, 0.9, 0.005, 0.6, t));
  o.start(t);
  o.stop(t + 0.7);
  const n = noise(c, 0.3);
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 900;
  n.connect(f).connect(env(c, 0.6, 0.003, 0.25, t));
  n.start(t);
}

/** Soft low gong for a draw. */
export function sfxDraw() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  for (const [freq, gain] of [[110, 0.35], [165, 0.15], [262, 0.06]] as const) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    o.connect(env(c, gain, 0.02, 1.6, t));
    o.start(t);
    o.stop(t + 1.8);
  }
}
