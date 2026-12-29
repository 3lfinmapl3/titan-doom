/**
 * Turns the raw recordings in ClaudeAssets/art_v1/sfx into game-ready files in
 * public/assets/v1/sfx. Plain Node, no downloads.
 *
 * WAV: cuts the silence at both ends, fades the edges so nothing clicks or
 * stops dead, brings every clip to its target loudness and writes 16-bit PCM.
 * MP3: copied as they are (levels are set in src/audio/Samples.ts).
 *
 * Usage: node tools/process-sfx.mjs [sourceDir]
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = process.argv[2] ?? join(root, '..', 'art_v1', 'sfx');
const DEST = join(root, 'public', 'assets', 'v1', 'sfx');

/** peak: loudest sample afterwards; max: longest length; out: fade-out; mono: small UI cues. */
const WAVS = {
  tech_pickup: { from: 'Alien_Tech_Picked_Up.wav', peak: 0.7, out: 0.1 },
  boss_signal: { from: 'BOSS_Signal.wav', peak: 0.8, out: 0.4 },
  buy_powerup: { from: 'Buying_Powerup.wav', peak: 0.6, out: 0.1, mono: true },
  title_reveal: { from: 'game_title_reveal.wav', peak: 0.85, out: 1 },
  door_close_2: { from: 'Hangar_Door_Close_2.wav', peak: 0.75, out: 0.3 },
  launch: { from: 'Launch_And_Advance.wav', peak: 0.7, out: 0.08, mono: true },
  error: { from: 'Multiplayer_Error.wav', peak: 0.55, out: 0.08, mono: true },
  critical: { from: 'Player_Critical.wav', peak: 0.6, out: 0.25, mono: true },
  power_up: { from: 'Power_Up_1.wav', peak: 0.65, out: 0.3 },
  ship_zoom: { from: 'spaceship_zoom.wav', peak: 0.6, out: 0.08 },
  ship_upgrade: { from: 'Space_Ship_Upgrade.wav', peak: 0.75, out: 0.6 },
  super_boss: { from: 'SUPER_BOSS.wav', peak: 0.9, out: 1.5 },
  ship_surf: { from: 'Surfing_space_ship.wav', peak: 0.5, out: 0.05, mono: true },
  whoosh_1: { from: 'whoosh_1.wav', peak: 0.6, out: 0.3 },
  whoosh_2: { from: 'whoosh_2.wav', peak: 0.6, out: 0.4 },
};
const MP3S = {
  door_close_1: 'Hangar_Door_Close.mp3',
  door_open_1: 'Hangar_Door_Open.mp3',
  door_open_2: 'Hangar_Door_Open_2.mp3',
  wave_incoming: 'Wave_incoming.mp3',
};
/** The soundtrack, from ClaudeAssets/music_v2. Copied as it is; the game does the cutting (src/config/music.ts). */
const MUSIC_SOURCE = join(root, '..', 'music_v2');
const MUSIC_DEST = join(root, 'public', 'assets', 'v2', 'music');
const MUSIC = ['menu_theme', 'menu_theme_2', 'fight_1', 'fight_2', 'fight_3', 'boss_2', 'titan', 'a1_dread', 'a1_escape', 'a1_signal', 'a1_hunted', 'a1_home', 'a1_hangar', 'a1_yard', 'a1_alone'];
/**
 * Pieces cut out of long recordings, for things that must hit on the spot. Cut between MP3 frames, so nothing is
 * encoded twice. `lead` seconds come along in front: the first frames lean on earlier ones and may not decode cleanly.
 * src/audio/Samples.ts starts after them.
 */
const CUTS = { sting_victory: { from: 51.72, to: 60.2, lead: 0.2 } };
/** Anything quieter than this share of the peak counts as silence. */
const SILENCE = 0.012;
const FADE_IN = 0.004;

function readWav(path) {
  const b = readFileSync(path);
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`${path}: not a WAV file`);
  let fmt = null;
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('latin1', p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data' && fmt) {
      const bytes = fmt.bits / 8;
      if (bytes !== 2 && bytes !== 3) throw new Error(`${path}: ${fmt.bits}-bit audio is not supported`);
      const frames = Math.floor(Math.min(size, b.length - p - 8) / bytes / fmt.channels);
      const data = Array.from({ length: fmt.channels }, () => new Float32Array(frames));
      for (let f = 0; f < frames; f++) {
        for (let c = 0; c < fmt.channels; c++) data[c][f] = b.readIntLE(p + 8 + (f * fmt.channels + c) * bytes, bytes) / 2 ** (fmt.bits - 1);
      }
      return { rate: fmt.rate, data };
    }
    p += 8 + size + (size % 2);
  }
  throw new Error(`${path}: no audio data`);
}

function writeWav(path, rate, data) {
  const ch = data.length;
  const n = data[0].length;
  const b = Buffer.alloc(44 + n * ch * 2);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(b.length - 8, 4);
  b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * ch * 2, 28);
  b.writeUInt16LE(ch * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(n * ch * 2, 40);
  for (let f = 0; f < n; f++) {
    for (let c = 0; c < ch; c++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[c][f])) * 32767), 44 + (f * ch + c) * 2);
  }
  writeFileSync(path, b);
}

function convert(name, spec) {
  const { rate, data: raw } = readWav(join(SOURCE, spec.from));
  let data = raw;
  if (spec.mono && raw.length > 1) data = [raw[0].map((v, i) => (v + raw[1][i]) / 2)];
  let peak = 0;
  for (const c of data) for (const v of c) peak = Math.max(peak, Math.abs(v));
  const loud = (i) => data.some((c) => Math.abs(c[i]) > peak * SILENCE);
  let a = 0;
  let z = data[0].length - 1;
  while (a < z && !loud(a)) a++;
  while (z > a && !loud(z)) z--;
  z = Math.min(data[0].length, z + Math.round(rate * 0.03));
  const n = z - a;
  const out = Math.min(n, rate * spec.out);
  data = data.map((c) => c.slice(a, z).map((v, i) =>
    v * (spec.peak / peak) * Math.min(1, i / (rate * FADE_IN)) * Math.min(1, (n - i) / out)));
  writeWav(join(DEST, `${name}.wav`), rate, data);
  process.stdout.write(`  ${name}.wav  ${(n / rate).toFixed(2)} s  (cut ${(a / rate).toFixed(2)} s from the start)` + '\n');
}

/** Bitrates (kbit/s) and sample rates of MPEG-1 Layer III. */
const KBITS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const RATES = [44100, 48000, 32000];
const FRAME = 1152;

function cutMp3(name, { from, to, lead }) {
  const path = join(MUSIC_SOURCE, `${name}.mp3`);
  const b = readFileSync(path);
  let p = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') p = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  const kept = [];
  let t = 0;
  while (p + 4 <= b.length && t < to) {
    // Sync, MPEG-1, Layer III.
    if (b[p] !== 0xff || (b[p + 1] & 0xfe) !== 0xfa) {
      p++;
      continue;
    }
    const kbits = KBITS[b[p + 2] >> 4];
    const rate = RATES[(b[p + 2] >> 2) & 3];
    if (!kbits || !rate) throw new Error(`${path}: unreadable frame`);
    const size = Math.floor((144000 * kbits) / rate) + ((b[p + 2] >> 1) & 1);
    const table = b.subarray(p, p + 200).toString('latin1');
    // The first frame may be a table of contents of the whole recording.
    const info = t === 0 && (table.includes('Xing') || table.includes('Info'));
    if (!info && t >= from - lead) kept.push(b.subarray(p, p + size));
    if (!info) t += FRAME / rate;
    p += size;
  }
  if (kept.length === 0) throw new Error(`${path}: nothing between ${from} and ${to} s`);
  writeFileSync(join(DEST, `${name}.mp3`), Buffer.concat(kept));
  process.stdout.write(`  ${name}.mp3  ${kept.length} frames` + '\n');
}

mkdirSync(DEST, { recursive: true });
mkdirSync(MUSIC_DEST, { recursive: true });
for (const [name, spec] of Object.entries(WAVS)) convert(name, spec);
for (const [name, from] of Object.entries(MP3S)) copyFileSync(join(SOURCE, from), join(DEST, `${name}.mp3`));
for (const name of MUSIC) copyFileSync(join(MUSIC_SOURCE, `${name}.mp3`), join(MUSIC_DEST, `${name}.mp3`));
for (const [name, spec] of Object.entries(CUTS)) cutMp3(name, spec);
process.stdout.write('Done.' + '\n');
