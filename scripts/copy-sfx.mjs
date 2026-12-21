// Copies the few CC0 clips the game uses (SFX Kit by Wyzowl, via @fastmotion/sfx) into public/sfx
// so they are served from the site itself. Runs before every build.
import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const CLIPS = [
  'foley-wood-touch', 'click-tap-firm', 'swish-hard', 'swish-medium', 'whoosh-fast-hard',
  'mechanical-latch-light', 'cinematic-metal-big', 'impact-heavy-hard', 'boom-hit-strong',
  'cinematic-drum-big', 'foley-card-slide', 'mechanical-slider-light',
];

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('@fastmotion/sfx/sounds.json'));
const index = JSON.parse(readFileSync(join(root, 'sounds.json'), 'utf8'));
const list = Array.isArray(index) ? index : index.sounds ?? Object.values(index);
const out = join(process.cwd(), 'public', 'sfx');
mkdirSync(out, { recursive: true });
for (const id of CLIPS) {
  const entry = list.find((s) => s.id === id);
  if (!entry) throw new Error(`Sound ${id} not found in @fastmotion/sfx`);
  cpSync(join(root, entry.file), join(out, `${id}.flac`));
}
console.log(`copied ${CLIPS.length} clips to public/sfx`);
