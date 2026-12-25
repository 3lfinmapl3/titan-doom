/**
 * Pixel style test (development only, never part of the build).
 * Open http://localhost:5173/tools/style-test/ while the dev server runs.
 *
 * Shows the story art in motion, and the same battle drawn as pixels and as
 * the game draws it today, at the game's own sprite sizes.
 */
import { ALIENS } from '../../src/config/aliens';
import { SHIPS } from '../../src/config/ships';
import { clamp, lerp } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { bayer, posterize, type PixelGrid } from '../../src/story/pixel/PixelGrid';
import { GLYPH_WIDTH, LINE_HEIGHT, drawText, wrapText } from '../../src/story/pixel/font';
import { BUST, drawHoffman, talkingFace, type Mood } from '../../src/story/pixel/hoffman';
import { MOTHERSHIP, drawMothership } from '../../src/story/pixel/mothership';
import { drawFalconFront, drawStingerFront } from '../../src/story/pixel/ships';

const W = 480;
const H = 270;
type Ctx = CanvasRenderingContext2D;

const makeCanvas = (w: number, h: number): Ctx => {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c.getContext('2d', { willReadFrequently: true })!;
};
const bake = (g: PixelGrid): HTMLCanvasElement => {
  const c = makeCanvas(g.width, g.height);
  c.putImageData(new ImageData(g.data, g.width, g.height), 0, 0);
  return c.canvas;
};
const loadImage = async (path: string): Promise<HTMLImageElement> => {
  const img = new Image();
  img.src = `/assets/${path}`;
  await img.decode();
  return img;
};

const stage = document.querySelector<HTMLCanvasElement>('#stage')!.getContext('2d')!;
const low = makeCanvas(W, H);
const layer = makeCanvas(W, H);

const [sky, falcon, stinger] = await Promise.all([loadImage('v1/bg_battle_1.jpg'), loadImage('ship_falcon_t0.png'), loadImage('alien_stinger.png')]);
const art = {
  falcon: bake(drawFalconFront()),
  stingers: [bake(drawStingerFront(0)), bake(drawStingerFront(1))] as const,
  mothership: bake(drawMothership(false)),
  wreck: bake(drawMothership(true)),
};

/** Few colours, but calm: dark sky stays flat instead of turning into a dither mesh. */
function posterizeSky(d: ImageData): void {
  for (let i = 0; i < d.data.length; i++) if (i % 4 !== 3) d.data[i] = Math.max(d.data[i]!, 11);
  posterize(d.data, d.width, 24, 0.45);
}

/** The game's own backdrop, reduced to story pixels. */
const pixelSky = (() => {
  const c = makeCanvas((H * 1.15 * sky.width) / sky.height, H * 1.15);
  c.filter = 'brightness(1.5) saturate(1.2)';
  c.drawImage(sky, 0, 0, c.canvas.width, c.canvas.height);
  const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  posterizeSky(d);
  c.putImageData(d, 0, 0);
  return c.canvas;
})();

const FIRE = ['#fffbe0', '#ffe27a', '#ffab35', '#f0562a', '#a3202c', '#4a1530', '#1c0f22'];
const THRUST = ['#ffffff', '#d6fbff', '#7fe9ff', '#38b8e8', '#1f6fb0', '#1b3a70', '#101c3a'];
/** A dithered fireball. `age` runs 0..1. */
function blast(c: Ctx, cx: number, cy: number, radius: number, age: number, colors = FIRE): void {
  if (age <= 0 || age >= 1) return;
  const r = radius * (1 - (1 - age) ** 3);
  for (let y = Math.floor(-r); y <= r; y++) {
    for (let x = Math.floor(-r); x <= r; x++) {
      const px = Math.round(cx + x);
      const py = Math.round(cy + y);
      const a = Math.atan2(y, x);
      const len = Math.hypot(x, y);
      const lump = 0.86 + Math.sin(a * 3 + radius) * 0.07 + Math.sin(a * 7 + radius * 2.3 + age * 3) * 0.05 + Math.sin(a * 13 - radius) * 0.04;
      // Billows: brighter and darker lobes inside the ball.
      const billow = radius > 20 ? Math.sin(x * 0.21 + radius) * Math.sin(y * 0.24 - age * 5) * 0.13 : 0;
      const d = len / (r * lump) + (len / r) * billow;
      const hole = age * 1.5 - 0.75;
      if (d > 1 || (hole > 0 && d < hole + (bayer(px, py) - 0.5) * 0.3)) continue;
      const i = Math.floor((d * 0.6 + age * 0.75) * colors.length + (bayer(px, py) - 0.5) * 1.6);
      if (i >= colors.length) continue;
      c.fillStyle = colors[Math.max(0, i)]!;
      c.fillRect(px, py, 1, 1);
    }
  }
}

/** Draws a painted sprite as pixels: shrunk, turned, then reduced to few colours. */
function pixelSprite(c: Ctx, img: CanvasImageSource, x: number, y: number, size: number, angle: number, levels = 7): void {
  const w = layer.canvas.width;
  const h = layer.canvas.height;
  layer.clearRect(0, 0, w, h);
  layer.save();
  layer.imageSmoothingQuality = 'high';
  layer.filter = 'brightness(1.25) contrast(1.1)';
  layer.translate(Math.round(x), Math.round(y));
  layer.rotate(angle);
  layer.drawImage(img, -size / 2, -size / 2, size, size);
  layer.restore();
  const x0 = Math.floor(clamp(x - size, 0, w - 1));
  const y0 = Math.floor(clamp(y - size, 0, h - 1));
  const sw = Math.ceil(clamp(x + size, x0 + 1, w)) - x0;
  const sh = Math.ceil(clamp(y + size, y0 + 1, h)) - y0;
  const d = layer.getImageData(x0, y0, sw, sh);
  posterize(d.data, sw, levels);
  layer.putImageData(d, x0, y0);
  c.drawImage(layer.canvas, x0, y0, sw, sh, x0, y0, sw, sh);
}

const text = (c: Ctx, s: string, x: number, y: number, color: string): void => {
  c.fillStyle = color;
  drawText(s, x, y, (px, py) => c.fillRect(px, py, 1, 1));
};

// ------------------------------------------------------------------ debris
const rng = new Rng(21);
const debris = Array.from({ length: 46 }, () => {
  const depth = rng.next() ** 1.6;
  const size = lerp(1.5, 13, depth);
  const n = rng.int(5, 8);
  return {
    x: rng.range(0, W + 120), depth,
    // Near pieces keep to the top and bottom, clear of the mothership's face.
    y: depth > 0.45 ? (rng.chance(0.5) ? rng.range(20, 62) : rng.range(200, 260)) : rng.range(0, H), spin: rng.range(-0.35, 0.35), phase: rng.range(0, 6),
    glow: rng.chance(0.25), points: Array.from({ length: n }, (_, i) => [(i / n) * Math.PI * 2, size * rng.range(0.45, 1.15)] as const),
  };
});
function drawDebris(c: Ctx, t: number, pan: number, near: boolean): void {
  for (const d of debris) {
    if (d.depth > 0.45 !== near) continue;
    const x = ((((d.x - pan * lerp(0.4, 2.6, d.depth) + t * 2 * d.depth) % (W + 120)) + W + 120) % (W + 120)) - 60;
    const a = d.phase + t * d.spin;
    const path = (scale: number, dx: number, dy: number): void => {
      c.beginPath();
      for (const [pa, r] of d.points) c.lineTo(x + dx + Math.cos(pa + a) * r * scale, d.y + dy + Math.sin(pa + a) * r * scale);
      c.fill();
    };
    c.fillStyle = near ? '#0b0c15' : '#12131f';
    path(1, 0, 0);
    c.fillStyle = near ? '#2b2c3f' : '#24253a';
    path(0.72, -1, -1);
    c.fillStyle = near ? '#565a72' : '#363953';
    path(0.34, -2, -2);
    if (d.glow && near) {
      c.fillStyle = Math.sin(t * 2 + d.phase) > 0 ? '#ff4a46' : '#7d0a1a';
      c.fillRect(Math.round(x), Math.round(d.y), 2, 1);
    }
  }
  harden(c);
}
/** Canvas paths are smoothed; this snaps their colours back to a small palette. */
function harden(c: Ctx): void {
  const d = c.getImageData(0, 0, W, H);
  posterize(d.data, W, 24);
  c.putImageData(d, 0, 0);
}

// ------------------------------------------------------------------ scenes
const BOOM = 6;
/** The slow pan, the mothership, and the Falcon bursting out in slow motion. */
function mothershipScene(t: number): void {
  const c = low;
  const pan = 90 * (1 - (1 - clamp(t / BOOM, 0, 1)) ** 2);
  const after = t - BOOM;
  const shake = after > 0 && after < 1.2 ? (1.2 - after) * 5 : 0;
  c.save();
  c.fillStyle = '#04050b';
  c.fillRect(0, 0, W, H);
  c.translate(Math.round(Math.sin(t * 71) * shake), Math.round(Math.cos(t * 57) * shake));
  c.drawImage(pixelSky, -Math.round(300 + pan * 0.4), -20);
  drawDebris(c, t, pan, false);
  const mx = Math.round(W / 2 - MOTHERSHIP.width / 2 + 150 - pan * 1.67);
  const my = Math.round(28 + Math.sin(t * 0.5) * 2);
  c.drawImage(after > 0.12 ? art.wreck : art.mothership, mx, my);
  // The reactor breathes.
  const pulse = 0.5 + Math.sin(t * 1.7) * 0.5;
  c.fillStyle = pulse > 0.5 ? '#fff2d8' : '#ffb08a';
  c.fillRect(mx + MOTHERSHIP.core.x - 3, my + MOTHERSHIP.core.y - 2, 6, 4);
  const ux = mx + MOTHERSHIP.unit.x;
  const uy = my + MOTHERSHIP.unit.y;
  if (after > 0) {
    // Real time for the blast, then slow motion.
    const slow = after < 0.35 ? after : 0.35 + (after - 0.35) * 0.3;
    blast(c, ux + 4, uy, 74, slow / 1.5);
    blast(c, ux + 34, uy - 16, 34, (slow - 0.12) / 1.1);
    blast(c, ux - 20, uy + 22, 28, (slow - 0.2) / 1.1);
    const r = new Rng(5);
    for (let i = 0; i < 60; i++) {
      const a = r.range(0, 6.28);
      const v = r.range(40, 190) * slow;
      c.fillStyle = FIRE[Math.min(6, Math.floor(slow * 5 + r.next() * 2))]!;
      c.fillRect(Math.round(ux + Math.cos(a) * v), Math.round(uy + Math.sin(a) * v * 0.8), i % 5 ? 1 : 3, i % 5 ? 1 : 2);
    }
    const f = clamp((after - 0.3) / 3.6, 0, 1);
    if (f > 0) {
      const fx = ux + f * 86;
      const fy = uy + f * 70;
      const turn = 2.3 + Math.sin(after * 3.1) * 0.5 * (1 - f);
      for (let i = 0; i < 10; i++) blast(c, fx - 8 - i * 6 * f, fy - 6 - i * 5 * f, 9 - i * 0.6, 0.15 + i * 0.07, THRUST);
      pixelSprite(c, falcon, fx, fy, 24 + f * 46, turn);
    }
  }
  drawDebris(c, t, pan, true);
  if (after > 0 && after < 0.1) {
    c.fillStyle = '#fffbe0';
    c.fillRect(-20, -20, W + 40, H + 40);
  }
  c.restore();
  const bars = 22;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, bars);
  c.fillRect(0, H - bars, W, bars);
  fade(c, clamp(t / 1.6, 0, 1));
}

/** Dithered fade from black. */
function fade(c: Ctx, visible: number): void {
  if (visible >= 1) return;
  c.fillStyle = '#000';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (bayer(x, y) >= visible) c.fillRect(x, y, 1, 1);
}

/** The Falcon flying at the camera, two Stingers close behind. */
function chaseScene(t: number): void {
  const c = low;
  c.drawImage(pixelSky, -430 - Math.round(Math.sin(t * 0.7) * 10), -22);
  const cx = W / 2;
  const cy = 118;
  blast(c, cx, cy - 4, 40, 0.42 + (Math.sin(t * 5) + 1) * 0.02);
  const r = new Rng(3);
  for (let i = 0; i < 70; i++) {
    const a = r.range(0, 6.28);
    const p = (r.next() + t * r.range(0.5, 1.1)) % 1;
    const d = 30 + p * p * 300;
    c.fillStyle = p > 0.6 ? '#9fd8e8' : p > 0.3 ? '#4d6f8e' : '#2a3550';
    const len = 1 + p * 14;
    for (let k = 0; k < len; k++) c.fillRect(Math.round(cx + Math.cos(a) * (d + k)), Math.round(cy + Math.sin(a) * (d + k) * 0.75), 1, 1);
  }
  const frame = Math.floor(t * 16) % 2;
  const bug = (x: number, y: number, s: number): void => {
    const img = art.stingers[frame]!;
    c.imageSmoothingEnabled = false;
    c.drawImage(img, Math.round(x - (img.width * s) / 2), Math.round(y - (img.height * s) / 2), Math.round(img.width * s), Math.round(img.height * s));
  };
  bug(142 + Math.sin(t * 1.9) * 14, 78 + Math.sin(t * 2.7) * 8, 1);
  bug(344 + Math.sin(t * 1.6 + 2) * 16, 70 + Math.cos(t * 2.3) * 9, 1);
  const fx = cx + Math.sin(t * 1.3) * 26;
  const fy = 172 + Math.sin(t * 2.1) * 7;
  // Shots passing the ship towards the camera.
  for (const [i, [sx, sy]] of ([[142, 82], [344, 74]] as const).entries()) {
    const p = (t * 1.5 + i * 0.5) % 1;
    const s = 1 + p * 7;
    const x = lerp(sx, i ? 470 : 20, p * p);
    const y = lerp(sy, 262, p * p);
    c.fillStyle = '#f0283a';
    c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), Math.ceil(s), Math.ceil(s));
    c.fillStyle = '#ffe3d0';
    c.fillRect(Math.round(x - s / 4), Math.round(y - s / 4), Math.ceil(s / 2), Math.ceil(s / 2));
  }
  // Engine light behind the hull, then the ship, banking in one-pixel steps.
  blast(c, fx, fy - 6, 24, 0.12, THRUST);
  const bank = Math.cos(t * 1.3) * 0.16;
  for (let x = 0; x < art.falcon.width; x++) c.drawImage(art.falcon, x, 0, 1, 64, Math.round(fx - 66 + x), Math.round(fy - 32 + (x - 66) * bank), 1, 64);
}

const CALL: readonly { who: string; mood: Mood; line: string; color: string }[] = [
  { who: 'CMDR. HOFFMAN', mood: 'alert', color: '#ffd27a', line: 'Come in, Falcon. Am I audible to you?' },
  { who: 'CMDR. HOFFMAN', mood: 'stern', color: '#ffd27a', line: 'Falcon, come in. Identify yourself, cadet, if that is really you.' },
  { who: 'CMDR. HOFFMAN', mood: 'grief', color: '#ffd27a', line: '...Cadet. You are the only signal left. Your squad is gone.' },
];
const LINE_TIME = 5;

/** Top view on autopilot, with the commander on the comms panel. */
function callScene(t: number): void {
  const c = low;
  const sy = Math.round((t * 9) % 26);
  c.drawImage(pixelSky, -430, -36 + sy);
  const r = new Rng(9);
  for (let i = 0; i < 60; i++) {
    const v = r.range(20, 150);
    c.fillStyle = v > 100 ? '#a9c4dd' : '#465873';
    c.fillRect(r.int(0, W), Math.round((r.range(0, H) + t * v) % H), 1, v > 100 ? 4 : 1);
  }
  const x = W / 2 + Math.sin(t * 0.8) * 18;
  const y = 88 + Math.sin(t * 1.7) * 4;
  for (let i = 0; i < 9; i++) blast(c, x + Math.sin(t * 30 + i) * 0.8, y + 30 + i * 3.4, 5 - i * 0.4, 0.05 + i * 0.09, THRUST);
  pixelSprite(c, falcon, x, y, 64, Math.cos(t * 0.8) * 0.12);

  const open = clamp((t - 0.3) / 0.35, 0, 1);
  if (open <= 0) return;
  const pw = 372;
  const ph = Math.round(106 * open);
  const px = (W - pw) / 2;
  const py = H - 12 - 53 - Math.round(ph / 2);
  c.fillStyle = '#071220';
  c.fillRect(px, py, pw, ph);
  c.fillStyle = '#38e8ff';
  for (const [bx, by, bw, bh] of [[0, 0, pw, 1], [0, ph - 1, pw, 1], [0, 0, 1, ph], [pw - 1, 0, 1, ph], [0, 0, 14, 3], [pw - 14, ph - 3, 14, 3]] as const) c.fillRect(px + bx, py + by, bw, bh);
  if (open < 1) return;
  const time = t - 0.65;
  const n = Math.floor(time / LINE_TIME) % CALL.length;
  const { who, mood, line, color } = CALL[n]!;
  const lt = time % LINE_TIME;
  const shown = Math.floor(lt * 26);
  const face = bake(drawHoffman(talkingFace(t, shown < line.length, mood)));
  c.fillStyle = '#0c2238';
  c.fillRect(px + 5, py + 5, BUST, BUST);
  // Signal noise: rows slip sideways when a line opens.
  for (let row = 0; row < BUST; row++) {
    const slip = lt < 0.25 && Math.sin(row * 1.7 + Math.floor(t * 20) * 9) > 0.4 ? 4 : 0;
    c.drawImage(face, 0, row, BUST - slip, 1, px + 5 + slip, py + 5 + row, BUST - slip, 1);
  }
  c.fillStyle = 'rgba(56,232,255,0.10)';
  for (let row = Math.floor(t * 8) % 3; row < BUST; row += 3) c.fillRect(px + 5, py + 5 + row, BUST, 1);
  text(c, who, px + 114, py + 13, color);
  wrapText(line, Math.floor((pw - 128) / GLYPH_WIDTH)).reduce((left, row, i) => {
    text(c, row.slice(0, Math.max(0, left)), px + 114, py + 33 + i * LINE_HEIGHT, '#d9f6ff');
    return left - row.length - 1;
  }, shown);
}

// ------------------------------------------------------------------ comparison
let pixelSize = 4;
const SHIP_SIZE = SHIPS.falcon.radius * SHIPS.falcon.drawScale;
const BUG_SIZE = ALIENS.stinger.radius * ALIENS.stinger.drawScale;
interface Placed { img: HTMLImageElement; x: number; y: number; size: number; angle: number }
/** The same battle moment in game units, mirrored so both halves hold the same things. */
const battle = (t: number): Placed[] =>
  [0, 960].flatMap((x0) => [
    { img: falcon, x: x0 + 480 + Math.sin(t) * 60, y: 700, size: SHIP_SIZE, angle: Math.cos(t) * 0.25 },
    { img: stinger, x: x0 + 300 + Math.sin(t * 1.4) * 70, y: 330, size: BUG_SIZE, angle: Math.PI + 0.3 },
    { img: stinger, x: x0 + 640 + Math.cos(t * 1.2) * 70, y: 260, size: BUG_SIZE, angle: Math.PI - 0.25 },
  ]);
const shots = (c: Ctx, k: number, t: number): void => {
  for (const x0 of [0, 960]) {
    for (let i = 0; i < 4; i++) {
      const y = 640 - ((t * 900 + i * 150) % 560);
      for (const dx of [-16, 16]) {
        c.fillStyle = '#38e8ff';
        c.fillRect(Math.round((x0 + 480 + Math.sin(t) * 60 + dx - 4) * k), Math.round(y * k), Math.max(1, Math.round(8 * k)), Math.round(30 * k));
      }
    }
  }
};
let half = makeCanvas(W, H);
let halfSky: HTMLCanvasElement | null = null;
function compareScene(t: number): void {
  const k = 1 / pixelSize;
  const w = Math.round(1920 * k);
  const h = Math.round(1080 * k);
  if (half.canvas.width !== w || !halfSky) {
    half = makeCanvas(w, h);
    half.drawImage(sky, 0, 0, sky.height * (8 / 9), sky.height, 0, 0, w / 2, h);
    const d = half.getImageData(0, 0, w, h);
    posterizeSky(d);
    const s = makeCanvas(w, h);
    s.putImageData(d, 0, 0);
    halfSky = s.canvas;
  }
  half.drawImage(halfSky, 0, 0);
  layer.canvas.width = w;
  layer.canvas.height = h;
  shots(half, k, t);
  for (const s of battle(t)) if (s.x < 960) pixelSprite(half, s.img, s.x * k, s.y * k, s.size * k, s.angle, 8);
  layer.canvas.width = W;
  layer.canvas.height = H;

  const c = stage;
  c.imageSmoothingEnabled = true;
  c.drawImage(sky, 0, 0, sky.height * (8 / 9), sky.height, 960, 0, 960, 1080);
  shots(c, 1, t);
  for (const s of battle(t)) {
    c.save();
    c.translate(s.x, s.y);
    c.rotate(s.angle);
    c.drawImage(s.img, -s.size / 2, -s.size / 2, s.size, s.size);
    c.restore();
  }
  c.imageSmoothingEnabled = false;
  c.drawImage(half.canvas, 0, 0, w / 2, h, 0, 0, 960, 1080);
  c.fillStyle = '#38e8ff';
  c.fillRect(958, 0, 4, 1080);
  c.fillStyle = '#cfe3ea';
  c.font = '30px Audiowide, system-ui, sans-serif';
  c.fillText('PIXEL', 40, 60);
  c.fillText('GAME ART TODAY', 1000, 60);
}

// ------------------------------------------------------------------ controls
interface View { name: string; note: string; length: number; draw: (t: number) => void; full?: boolean }
const VIEWS: readonly View[] = [
  { name: '1. Mothership', note: 'The pan, the blast, and the Falcon escaping in slow motion.', length: 11, draw: mothershipScene },
  { name: '2. Chase', note: 'Front view, with two Stingers close behind.', length: 6, draw: chaseScene },
  { name: "3. Hoffman's call", note: 'Top view on autopilot. Hoffman is alert, stern, then grieving.', length: 0.65 + LINE_TIME * CALL.length, draw: callScene },
  { name: '4. Pixels or today’s art', note: 'The same battle at the sizes the game uses. Left: as pixels. Right: the game’s art as it is now.', length: Infinity, draw: compareScene, full: true },
];
let view = 0;
let playAll = true;
let start = performance.now();

function drawView(index: number, t: number): void {
  const v = VIEWS[index]!;
  v.draw(t);
  if (v.full) return;
  // A flash hides each cut.
  if (index > 0 && playAll && t < 0.16) {
    low.fillStyle = '#fffbe0';
    low.fillRect(0, 0, W, H);
  }
  stage.imageSmoothingEnabled = false;
  stage.drawImage(low.canvas, 0, 0, 1920, 1080);
}

const buttons = (parent: string, labels: readonly string[], pick: (i: number) => void): HTMLButtonElement[] =>
  labels.map((label, i) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => pick(i);
    document.querySelector(parent)!.append(b);
    return b;
  });
const viewButtons = buttons('#views', ['Play all', ...VIEWS.map((v) => v.name)], (i) => {
  playAll = i === 0;
  show(playAll ? 0 : i - 1);
});
const SIZES = [4, 3, 2];
const sizeButtons = buttons('#sizes', ['Big pixels', 'Medium pixels', 'Small pixels'], (i) => {
  pixelSize = SIZES[i]!;
  refresh();
});
function refresh(): void {
  viewButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(playAll ? i === 0 : i === view + 1)));
  sizeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(SIZES[i] === pixelSize)));
  document.querySelector<HTMLElement>('#sizes')!.hidden = !VIEWS[view]!.full;
  document.querySelector('#note')!.textContent = VIEWS[view]!.note;
}
function show(index: number): void {
  view = index;
  start = performance.now();
  refresh();
}
function tick(): void {
  let t = (performance.now() - start) / 1000;
  if (t > VIEWS[view]!.length) {
    show(playAll ? (view + 1) % 3 : view);
    t = 0;
  }
  drawView(view, t);
  requestAnimationFrame(tick);
}
refresh();
requestAnimationFrame(tick);

// For checking single frames from the console.
Object.assign(window, { styleTest: { drawView, setSize: (n: number) => (pixelSize = n) } });
