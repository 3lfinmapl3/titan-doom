/**
 * Cuts an alien's own picture into torn plates with scorched, still glowing
 * edges, so what flies out of an explosion is recognisably what was shot.
 * One canvas per picture, made once.
 */
import type Phaser from 'phaser';

const GRID = 3;
const SRC = 216;
const CELL = SRC / GRID;
/** Room around a cell for its ragged edge. */
const PAD = 14;
const FRAME = CELL + PAD * 2;
/** Cells with less picture than this in them are left out. */
const MIN_FILL = 0.22;

const keyOf = (texture: string): string => `shards-${texture}`;
const counts = new Map<string, number>();

export const hasShards = (scene: Phaser.Scene, texture: string): boolean => scene.textures.exists(keyOf(texture));

/** Repeatable noise, so a picture always breaks the same way. */
function noise(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The texture with the pieces of `texture`; frame names are 0..count-1. */
export function shardsOf(scene: Phaser.Scene, texture: string): { key: string; count: number } {
  const key = keyOf(texture);
  if (!scene.textures.exists(key)) counts.set(key, cut(scene, texture, key));
  return { key, count: counts.get(key) ?? 1 };
}

function cut(scene: Phaser.Scene, texture: string, key: string): number {
  const canvas = scene.textures.createCanvas(key, FRAME * GRID, FRAME * GRID);
  if (!canvas) return 1;
  const ctx = canvas.getContext();
  const source = scene.textures.get(texture).getSourceImage() as CanvasImageSource;
  const rnd = noise([...texture].reduce((h, c) => h * 31 + c.charCodeAt(0), 7));
  // Corners of the tears, shared by neighbours so the plates fit together.
  const at = Array.from({ length: GRID + 1 }, (_, r) => Array.from({ length: GRID + 1 }, (_, c) => {
    const edge = r === 0 || c === 0 || r === GRID || c === GRID;
    const j = () => (edge ? 0 : (rnd() - 0.5) * CELL * 0.95);
    return [c * CELL + j(), r * CELL + j()] as [number, number];
  }));
  let count = 0;
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const outline = ragged([at[r]![c]!, at[r]![c + 1]!, at[r + 1]![c + 1]!, at[r + 1]![c]!], rnd);
      const fx = (count % GRID) * FRAME;
      const fy = Math.floor(count / GRID) * FRAME;
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx, fy, FRAME, FRAME);
      ctx.clip();
      ctx.translate(fx + PAD - c * CELL, fy + PAD - r * CELL);
      ctx.beginPath();
      outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(source, 0, 0, SRC, SRC);
      // Only where there is hull: burnt towards the tear, with a thin line still glowing.
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(20,12,8,0.28)';
      ctx.fillRect(0, 0, SRC, SRC);
      for (const [width, color] of [[22, 'rgba(12,7,5,0.45)'], [11, 'rgba(10,5,3,0.7)'], [3, 'rgba(255,120,30,0.75)'], [1.2, 'rgba(255,226,160,0.9)']] as const) {
        // The glow survives in patches, not as an outline.
        ctx.setLineDash(width < 5 ? [5 + rnd() * 9, 16 + rnd() * 26, 3 + rnd() * 5, 22 + rnd() * 30] : []);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      ctx.restore();
      if (fill(ctx, fx, fy) < MIN_FILL) {
        ctx.clearRect(fx, fy, FRAME, FRAME);
        continue;
      }
      canvas.add(String(count), 0, fx, fy, FRAME, FRAME);
      count++;
    }
  }
  canvas.refresh();
  if (count === 0) canvas.add('0', 0, 0, 0, FRAME, FRAME);
  return Math.max(1, count);
}

/** Breaks every side of an outline into small random steps. */
function ragged(corners: [number, number][], rnd: () => number): [number, number][] {
  return corners.flatMap(([x, y], i) => {
    const [nx, ny] = corners[(i + 1) % corners.length]!;
    return [0, 0.2, 0.4, 0.6, 0.8].map((t): [number, number] => {
      const j = t === 0 ? 0 : (rnd() - 0.5) * 24;
      return [x + (nx - x) * t + j * Math.sign(ny - y || 1) * 0.6, y + (ny - y) * t + j];
    });
  });
}

function fill(ctx: CanvasRenderingContext2D, x: number, y: number): number {
  const { data } = ctx.getImageData(x, y, FRAME, FRAME);
  let solid = 0;
  let seen = 0;
  for (let i = 3; i < data.length; i += 4 * 7) {
    seen++;
    if (data[i]! > 90) solid++;
  }
  return (solid / seen) * (FRAME * FRAME) / (CELL * CELL);
}
