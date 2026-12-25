/**
 * Pictures for the hazard field, made in code: rocks and ice shaded from a
 * height map, torn pieces of the game's own aliens, station scrap, and the
 * devices. Each is made the first time it is needed.
 *
 * A painted picture loaded under the same key wins, so finished art can replace
 * any of these without touching the code that draws them.
 */
import type Phaser from 'phaser';
import type { DeviceKind, RockLook } from '../config/hazards';
import { clamp } from '../core/math';
import { Rng } from '../core/rng';
import { TEX } from './textures';

export const rockTexture = (look: string, piece: number): string => `hazard-${look}-${piece}`;
export const deviceTexture = (kind: DeviceKind): string => `hazard-${kind}`;
const SIZE = 256;

type Paint = (c: CanvasRenderingContext2D, piece: number, scene: Phaser.Scene) => void;

export function ensureRock(scene: Phaser.Scene, look: string, piece: number): string {
  return ensure(scene, rockTexture(look, piece), SIZE, (c) => ROCKS[look as RockLook](c, piece, scene));
}

export function ensureDevice(scene: Phaser.Scene, kind: DeviceKind): string {
  return ensure(scene, deviceTexture(kind), 128, (c) => {
    c.translate(64, 64);
    DEVICES[kind](c);
  });
}

function ensure(scene: Phaser.Scene, key: string, size: number, paint: (c: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, size, size);
  if (tex) {
    paint(tex.context);
    tex.refresh();
  }
  return key;
}

// ---------------------------------------------------------------- rocks

type Rgb = readonly [number, number, number];
interface Stone {
  dark: Rgb;
  light: Rgb;
  /** Veins that catch the light, and how strong they are. */
  vein: Rgb;
  veins: number;
  craters: number;
  rough: number;
}

const STONE: Stone = { dark: [30, 27, 34], light: [168, 150, 138], vein: [150, 118, 88], veins: 0.25, craters: 9, rough: 1 };
const ICE: Stone = { dark: [18, 40, 66], light: [206, 234, 250], vein: [120, 214, 255], veins: 0.75, craters: 3, rough: 0.7 };

const ROCKS: Readonly<Record<RockLook, Paint>> = {
  asteroid: (c, piece) => stone(c, 300 + piece, STONE),
  ice: (c, piece) => stone(c, 700 + piece, ICE),
  titan: (c, piece, scene) => alienScrap(c, piece, scene),
  yard: (c, piece) => stationScrap(c, piece),
};

/** Smooth random hills: value noise on a lattice. */
function hills(seed: number): (x: number, y: number) => number {
  const rng = new Rng(seed);
  const n = 32;
  const v = Array.from({ length: n * n }, () => rng.next());
  const at = (x: number, y: number): number => v[(((y % n) + n) % n) * n + (((x % n) + n) % n)]!;
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = ease(x - xi);
    const w = ease(y - yi);
    const top = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u;
    const low = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u;
    return top * (1 - w) + low * w;
  };
}

/** A lump of rock: an uneven outline, hills and craters, lit from the upper left. */
function stone(c: CanvasRenderingContext2D, seed: number, s: Stone): void {
  const rng = new Rng(seed);
  const noise = hills(seed * 7 + 1);
  const squash = rng.range(0.74, 0.95);
  const turn = rng.range(0, Math.PI);
  const pits = Array.from({ length: s.craters }, () => {
    const a = rng.range(0, Math.PI * 2);
    const d = Math.sqrt(rng.next()) * 0.72;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: rng.range(0.07, 0.24) };
  });
  const n = SIZE;
  const height = new Float32Array(n * n).fill(-1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const px = (i / n) * 2 - 1;
      const py = (j / n) * 2 - 1;
      const u = px * Math.cos(turn) + py * Math.sin(turn);
      const v = (py * Math.cos(turn) - px * Math.sin(turn)) / squash;
      const d = Math.hypot(u, v);
      const a = Math.atan2(v, u);
      const edge = 0.72 + noise(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 9) * 0.26 + (noise(Math.cos(a) * 5 + 20, Math.sin(a) * 5 + 20) - 0.5) * 0.1;
      if (d >= edge) continue;
      let h = Math.sqrt(1 - (d / edge) ** 2) * 0.8;
      h += (noise(px * 3 + 5, py * 3 + 5) - 0.5) * 0.34 * s.rough + (noise(px * 9, py * 9) - 0.5) * 0.13 * s.rough + (noise(px * 24, py * 24) - 0.5) * 0.045;
      for (const p of pits) {
        const q = Math.hypot(px - p.x, py - p.y) / p.r;
        if (q < 1.25) h += q < 1 ? (q * q - 1) * p.r * 0.75 : (1.25 - q) * p.r * 0.7;
      }
      height[j * n + i] = Math.max(0, h);
    }
  }
  const img = c.createImageData(n, n);
  const h = (i: number, j: number, own: number): number => {
    const v = height[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)]!;
    return v < 0 ? Math.min(own, 0) : v;
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const own = height[j * n + i]!;
      if (own < 0) continue;
      const nx = (h(i - 1, j, own) - h(i + 1, j, own)) * 34;
      const ny = (h(i, j - 1, own) - h(i, j + 1, own)) * 34;
      const len = Math.hypot(nx, ny, 1);
      const sun = Math.max(0, (nx * -0.55 + ny * -0.62 + 0.56) / len);
      const rim = Math.max(0, (nx * 0.7 + ny * 0.6) / len) * 0.2;
      const lit = clamp(0.08 + sun * 1.05, 0, 1);
      const px = i / n;
      const py = j / n;
      const crack = Math.max(0, 1 - Math.abs(noise(px * 7 + 40, py * 7 + 40) - 0.5) * 26) * s.veins;
      const k = j * n + i;
      const grain = 0.92 + noise(px * 60, py * 60) * 0.16;
      for (let ch = 0; ch < 3; ch++) {
        const base = (s.dark[ch]! + (s.light[ch]! - s.dark[ch]!) * lit) * grain;
        img.data[k * 4 + ch] = base + (s.vein[ch]! - base) * crack * (0.25 + lit * 0.6) + rim * [90, 130, 200][ch]!;
      }
      // Soft edge.
      const inside = [height[k - 1], height[k + 1], height[k - n], height[k + n]].filter((v) => (v ?? -1) >= 0).length;
      img.data[k * 4 + 3] = inside === 4 ? 255 : 60 + inside * 40;
    }
  }
  c.putImageData(img, 0, 0);
}

/** Part of an alien's picture each piece is torn from, as shares of its size. */
const TORN: readonly { key: string; x: number; y: number; w: number; h: number }[] = [
  { key: TEX.juggernautBare, x: 0, y: 0, w: 0.55, h: 1 },
  { key: TEX.alien('medic'), x: 0.45, y: 0, w: 0.55, h: 0.8 },
  { key: TEX.juggernautCracked, x: 0.2, y: 0.4, w: 0.8, h: 0.6 },
  { key: TEX.alien('drone'), x: 0, y: 0.25, w: 0.7, h: 0.75 },
  { key: TEX.alien('splitter'), x: 0.3, y: 0, w: 0.7, h: 0.7 },
];

function ragged(c: CanvasRenderingContext2D, rng: Rng, teeth: number, reach: readonly [number, number]): () => void {
  const edge = Array.from({ length: teeth }, (_, i) => {
    const a = (i / teeth) * Math.PI * 2;
    const r = SIZE * (i % 2 ? rng.range(reach[1] - 0.07, reach[1]) : rng.range(reach[0], reach[0] + 0.1));
    return { x: SIZE / 2 + Math.cos(a) * r, y: SIZE / 2 + Math.sin(a) * r };
  });
  return () => {
    c.beginPath();
    edge.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
  };
}

/** Jagged, burnt-out pieces of alien ships, with embers along the break. */
function alienScrap(c: CanvasRenderingContext2D, piece: number, scene: Phaser.Scene): void {
  const look = TORN[piece % TORN.length]!;
  const src = scene.textures.get(look.key).getSourceImage() as HTMLImageElement;
  const outline = ragged(c, new Rng(piece + 11), 26, [0.32, 0.49]);
  c.save();
  outline();
  c.clip();
  c.drawImage(src, look.x * src.width, look.y * src.height, look.w * src.width, look.h * src.height, 0, 0, SIZE, SIZE);
  c.restore();
  // Dead metal: the living glow goes out.
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(24, 27, 38, 0.74)';
  c.fillRect(0, 0, SIZE, SIZE);
  c.lineJoin = 'round';
  for (const [width, color] of [[16, 'rgba(8, 8, 14, 0.75)'], [5, 'rgba(255, 110, 40, 0.55)']] as const) {
    outline();
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.globalCompositeOperation = 'source-over';
}

/** Plating, girders and cargo from around the station. */
function stationScrap(c: CanvasRenderingContext2D, piece: number): void {
  const rng = new Rng(piece * 31 + 5);
  const outline = ragged(c, rng, 12, [0.34, 0.47]);
  c.save();
  outline();
  c.clip();
  const base = c.createLinearGradient(0, 0, SIZE, SIZE);
  base.addColorStop(0, '#8d99ab');
  base.addColorStop(0.5, '#4a5568');
  base.addColorStop(1, '#1c222e');
  c.fillStyle = base;
  c.fillRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < 26; i++) {
    const w = rng.range(24, 78);
    const h = rng.range(16, 48);
    const x = Math.round(rng.range(-20, SIZE) / 8) * 8;
    const y = Math.round(rng.range(-20, SIZE) / 8) * 8;
    c.fillStyle = rng.chance(0.12) ? 'rgba(214, 130, 40, 0.55)' : rng.chance(0.5) ? 'rgba(10, 14, 22, 0.38)' : 'rgba(170, 186, 208, 0.2)';
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(225, 236, 255, 0.28)';
    c.fillRect(x, y, w, 2);
    c.fillStyle = 'rgba(0, 0, 0, 0.5)';
    c.fillRect(x, y + h - 2, w, 3);
  }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = rng.chance(0.5) ? '#7fe9ff' : '#ffc46a';
    c.fillRect(rng.range(50, SIZE - 60), rng.range(50, SIZE - 60), rng.range(8, 20), 4);
  }
  c.restore();
  c.lineJoin = 'round';
  outline();
  c.lineWidth = 9;
  c.strokeStyle = '#11151d';
  c.stroke();
  outline();
  c.lineWidth = 2.5;
  c.strokeStyle = 'rgba(190, 210, 235, 0.5)';
  c.stroke();
}

// ---------------------------------------------------------------- devices (128 px, drawn around the middle)

function shell(c: CanvasRenderingContext2D, r: number, light: string, mid: string, dark: string): void {
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, light);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  disc(c, r);
}

function disc(c: CanvasRenderingContext2D, r: number): void {
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
}

function lens(c: CanvasRenderingContext2D, r: number, core: string, color: string, edge: string): void {
  const g = c.createRadialGradient(0, 0, 1, 0, 0, r);
  g.addColorStop(0, core);
  g.addColorStop(0.4, color);
  g.addColorStop(1, edge);
  c.fillStyle = g;
  disc(c, r);
}

function around(c: CanvasRenderingContext2D, n: number, draw: () => void): void {
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i / n) * Math.PI * 2);
    draw();
    c.restore();
  }
}

const DEVICES: Readonly<Record<DeviceKind, (c: CanvasRenderingContext2D) => void>> = {
  // A dark spiked ball with a red lens.
  mine(c) {
    around(c, 8, () => {
      c.fillStyle = '#4a4f60';
      c.beginPath();
      c.moveTo(30, -8);
      c.lineTo(60, 0);
      c.lineTo(30, 8);
      c.fill();
    });
    shell(c, 40, '#7d8498', '#333746', '#0d0e15');
    c.strokeStyle = '#12131b';
    c.lineWidth = 3;
    around(c, 4, () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(40, 0);
      c.stroke();
    });
    lens(c, 15, '#ffe3d0', '#ff3a3a', '#5a0712');
  },
  // A pressure tank with amber windows.
  fuel(c) {
    c.fillStyle = '#20242e';
    for (const y of [-50, 34]) c.fillRect(-17, y, 34, 16);
    const g = c.createLinearGradient(-32, 0, 32, 0);
    for (const [at, color] of [[0, '#1b1e27'], [0.28, '#8b94a6'], [0.5, '#596174'], [1, '#12141b']] as const) g.addColorStop(at, color);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(-32, -42, 64, 84, 20);
    c.fill();
    c.fillStyle = '#e0861f';
    c.fillRect(-32, -26, 64, 7);
    c.fillRect(-32, 19, 64, 7);
    const glow = c.createLinearGradient(0, -14, 0, 14);
    glow.addColorStop(0, '#fff0b8');
    glow.addColorStop(1, '#ff8a1e');
    c.fillStyle = glow;
    for (const x of [-20, -6, 8]) c.fillRect(x, -13, 10, 26);
  },
  // One pylon: three legs around a live tip.
  wire(c) {
    around(c, 3, () => {
      c.fillStyle = '#3d4556';
      c.beginPath();
      c.moveTo(8, -11);
      c.lineTo(54, -5);
      c.lineTo(54, 5);
      c.lineTo(8, 11);
      c.fill();
      c.fillStyle = '#7b879c';
      c.fillRect(12, -9, 36, 3);
    });
    shell(c, 24, '#98a4ba', '#3e4758', '#10131b');
    lens(c, 12, '#ffffff', '#ffe04a', '#6b4a00');
  },
  // A black core inside a ring of light.
  well(c) {
    const g = c.createRadialGradient(0, 0, 20, 0, 0, 62);
    g.addColorStop(0, 'rgba(190, 150, 255, 1)');
    g.addColorStop(0.25, 'rgba(120, 80, 255, 0.75)');
    g.addColorStop(1, 'rgba(60, 20, 160, 0)');
    c.fillStyle = g;
    disc(c, 62);
    c.fillStyle = '#020106';
    disc(c, 25);
    c.strokeStyle = 'rgba(235, 220, 255, 0.95)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 26, 0, Math.PI * 2);
    c.stroke();
  },
  // An old gun: a base ring and twin barrels pointing right.
  turret(c) {
    around(c, 6, () => {
      c.fillStyle = '#2c3342';
      c.fillRect(34, -8, 18, 16);
    });
    shell(c, 40, '#6d788c', '#2f3746', '#0f1219');
    for (const y of [-13, 5]) {
      const g = c.createLinearGradient(0, y, 0, y + 8);
      g.addColorStop(0, '#b0bccf');
      g.addColorStop(1, '#2b3240');
      c.fillStyle = g;
      c.fillRect(6, y, 56, 8);
      c.fillStyle = '#10131a';
      c.fillRect(54, y - 2, 8, 12);
    }
    shell(c, 21, '#a5b1c6', '#4a5466', '#161a23');
  },
};
