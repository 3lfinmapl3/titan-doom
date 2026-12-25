/**
 * Builds a solid ship out of its top-view painting. The painting's outline is
 * the ship's outline; the HullSpec says how tall it is where. The result is a
 * closed skin (deck and belly), real nozzles to look into, and landing gear.
 *
 * Ship space: x right, y up, z towards the nose, 1 = the painting's edge, 0 in
 * the middle of the ship. No
 * Phaser and no WebGL here, only numbers.
 */
import { clamp } from '../../core/math';
import type { Body, HullSpec } from './hulls';

/** Per vertex: position 3, normal 3, painting 2, colour 3, share of the painting, heat. */
export const STRIDE = 13;

export interface Part {
  vertices: Float32Array;
  indices: Uint16Array;
}

export interface ShipMesh {
  hull: Part;
  gear: Part;
  /** Middle of each nozzle's mouth. */
  mouths: readonly { x: number; y: number; z: number; r: number }[];
  /** Tips of the wings, for the lights. */
  tips: readonly { x: number; y: number; z: number }[];
  /** Height of the ship's middle above its feet when it stands level. */
  stance: number;
}

/** Whether the painting covers a point, both 0..1 from its top left corner. */
export type Outline = (u: number, v: number) => boolean;

const GRID = 168;
/** Height falls to nothing over this distance from the outline. */
const ROUND = 0.014;
/** How far painted flames reach behind a nozzle. */
export const FLAME = 0.1;
/** Length of a nozzle. */
const NOZZLE = 0.085;

type V = readonly [number, number, number];

class Builder {
  private readonly v: number[] = [];
  private readonly i: number[] = [];

  get count(): number {
    return this.v.length / STRIDE;
  }

  vertex(p: V, n: V, uv: readonly [number, number], color: V, painted: number, heat = 0): number {
    this.v.push(...p, ...n, ...uv, ...color, painted, heat);
    return this.count - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.i.push(a, b, c);
  }

  /** A flat four-sided face with its own normal. */
  face(a: V, b: V, c: V, d: V, color: V): void {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [wx, wy, wz] = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = unit([uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]);
    const [i, j, k, l] = [a, b, c, d].map((p) => this.vertex(p, n, [0, 0], color, 0)) as [number, number, number, number];
    this.triangle(i, j, k);
    this.triangle(i, k, l);
  }

  box([x, y, z]: V, [w, h, d]: V, color: V): void {
    const p = (a: number, b: number, c: number): V => [x + (a * w) / 2, y + (b * h) / 2, z + (c * d) / 2];
    this.face(p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), color);
    this.face(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), color);
    this.face(p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), p(1, -1, -1), color);
    this.face(p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), p(-1, -1, 1), color);
    this.face(p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), p(-1, -1, -1), color);
    this.face(p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1), color);
  }

  build(): Part {
    return { vertices: Float32Array.from(this.v), indices: Uint16Array.from(this.i) };
  }
}

const unit = ([x, y, z]: V): V => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/** Half width of a body at `y`, 0 beyond its ends. */
export function halfAt(body: Body, y: number): number {
  const { line } = body;
  if (y < line[0]![0] || y > line[line.length - 1]![0]) return 0;
  const i = Math.max(1, line.findIndex(([at]) => at >= y));
  const [y0, h0] = line[i - 1]!;
  const [y1, h1] = line[i]!;
  return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0 || 1);
}

/** Height of the deck above the middle plane, before the outline rounds it off. */
export function rise(spec: HullSpec, x: number, y: number): number {
  let top = spec.wing;
  for (const b of spec.bodies) {
    const half = halfAt(b, y);
    const off = Math.abs(Math.abs(x) - b.x);
    if (half <= 0 || off >= half) continue;
    top = Math.max(top, half * b.tall * Math.pow(1 - (off / half) ** 2, 0.62));
  }
  return top;
}

/** Distance to the outline from every grid point inside it, in shares of the painting. */
function distances(inside: Uint8Array, n: number): Float32Array {
  const d = new Float32Array(n * n);
  const diagonal = Math.SQRT2;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= n || y >= n ? 0 : d[y * n + x]!);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? 1e6 : 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = Math.min(d[y * n + x]!, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + diagonal, at(x + 1, y - 1) + diagonal);
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) d[y * n + x] = Math.min(d[y * n + x]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + diagonal, at(x - 1, y + 1) + diagonal);
  // The steps of the grid would show as ripples along the edges: smooth them out.
  let from = d;
  for (let pass = 0; pass < 2; pass++) {
    const to = new Float32Array(from.length);
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
      const i = y * n + x;
      to[i] = (from[i]! * 4 + (from[i - 1]! + from[i + 1]! + from[i - n]! + from[i + n]!) * 2 + from[i - n - 1]! + from[i - n + 1]! + from[i + n - 1]! + from[i + n + 1]!) / 16;
    }
    from = to;
  }
  return from.map((v) => v / (n - 1));
}

const STEEL: V = [0.17, 0.18, 0.22];
const DARK: V = [0.055, 0.055, 0.07];
const HOT: V = [0.02, 0.02, 0.03];

/** The painted nozzle makes way for a solid one, and behind it the painting shows fire, not ship. */
export const inFlame = (spec: HullSpec, x: number, y: number): boolean =>
  spec.engines.some((e) => y > e.y - NOZZLE * 0.8 && y < e.y + FLAME && Math.abs(x - e.x) < e.r * 1.4);

export function buildShip(outline: Outline, spec: HullSpec): ShipMesh {
  const n = GRID + 1;
  const inside = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [u, v] = [i / GRID, j / GRID];
    inside[j * n + i] = outline(u, v) && !inFlame(spec, u - 0.5, v) ? 1 : 0;
  }
  const first = inside.indexOf(1);
  const middle = (Math.floor(first / n) + Math.floor(inside.lastIndexOf(1) / n)) / 2 / GRID;
  const d = distances(inside, n);
  const lift = (x: number, y: number): number => {
    const f = spec.fold;
    if (!f) return 0;
    const out = Math.max(0, Math.abs(x) - f.x);
    // The wings' trailing edges reach back further the further out they are: leave them flat.
    return out * f.slope * clamp((y - f.y - out * 0.35) / 0.012, 0, 1);
  };
  const deck = new Float32Array(n * n);
  const belly = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const at = j * n + i;
    const [x, y] = [i / GRID - 0.5, j / GRID];
    // Nothing at the outline itself, so the edge the painting cuts is thin and straight.
    const round = Math.pow(clamp((d[at]! - 1.4 / GRID) / ROUND, 0, 1), 0.65);
    const h = rise(spec, x, y) * round;
    const l = lift(x, y);
    deck[at] = l + h;
    belly[at] = l - Math.min(h, spec.wing * round + (h - spec.wing * round) * 0.62);
  }

  const hull = new Builder();
  for (const [field, side] of [[deck, 1], [belly, -1]] as const) {
    const index = new Int32Array(n * n).fill(-1);
    const h = (i: number, j: number): number => field[clamp(j, 0, GRID) * n + clamp(i, 0, GRID)]!;
    const corner = (i: number, j: number): number => {
      const at = j * n + i;
      if (index[at]! < 0) {
        const [u, v] = [i / GRID, j / GRID];
        const normal = unit([-(h(i + 1, j) - h(i - 1, j)) * (GRID / 2) * side, side, (h(i, j + 1) - h(i, j - 1)) * (GRID / 2) * side]);
        const shade = side > 0 ? 1 : 0.45;
        index[at] = hull.vertex([u - 0.5, h(i, j), middle - v], normal, [u, v], [shade, shade, shade], 1);
      }
      return index[at]!;
    };
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
      // One ring of cells beyond the outline: the painting itself cuts the edge.
      if (!(inside[j * n + i]! | inside[j * n + i + 1]! | inside[(j + 1) * n + i]! | inside[(j + 1) * n + i + 1]!)) continue;
      const [a, b, c, e] = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
      hull.triangle(a, b, c);
      hull.triangle(a, c, e);
    }
  }

  const mouths = spec.engines.map((e) => {
    // Level with the middle of the body it sits in.
    const y = clamp(rise(spec, e.x, e.y - 0.045) * 0.2, 0, e.r * 0.6);
    const z = middle - e.y;
    nozzle(hull, e.x, y, z, e.r);
    return { x: e.x, y, z, r: e.r };
  });

  // Feet: one under the nose, two under the wings' roots.
  const gear = new Builder();
  const low = Math.max(...spec.bodies.map((b) => Math.max(...b.line.map(([, half]) => half * b.tall))));
  const stance = low * 0.62 + 0.085;
  const main = spec.bodies[0]!;
  const front = main.line[0]![0] + (main.line[main.line.length - 1]![0] - main.line[0]![0]) * 0.24;
  const rear = main.line[0]![0] + (main.line[main.line.length - 1]![0] - main.line[0]![0]) * 0.68;
  for (const [x, y] of [[0, front], [-0.095, rear], [0.095, rear]] as const) foot(gear, x, middle - y, stance);

  return { hull: hull.build(), gear: gear.build(), mouths, tips: wingTips(inside, n, middle, lift), stance };
}

/** The middle of the outline's far left and right ends. */
function wingTips(inside: Uint8Array, n: number, middle: number, lift: (x: number, y: number) => number): ShipMesh['tips'] {
  for (let i = 0; i < n; i++) {
    const rows: number[] = [];
    for (let j = 0; j < n; j++) if (inside[j * n + i]) rows.push(j);
    if (rows.length < 3) continue;
    const y = rows[rows.length >> 1]! / GRID;
    const x = i / GRID - 0.5;
    return [{ x, y: lift(x, y), z: middle - y }, { x: -x, y: lift(x, y), z: middle - y }];
  }
  return [];
}

/** A petalled bell one can look into; the glowing disc sits deep inside. */
function nozzle(b: Builder, cx: number, cy: number, cz: number, r: number): void {
  const SIDES = 28;
  // [how far in front of the mouth, radius, colour, heat], outside first, then over the lip and in.
  const rings: readonly (readonly [number, number, V, number])[] = [
    [NOZZLE, r * 1.12, STEEL, 0], [0.05, r * 1.2, STEEL, 0], [0.046, r * 1.06, DARK, 0], [0, r * 0.94, STEEL, 0.05],
    [-0.002, r * 0.84, STEEL, 0.25], [0.02, r * 0.74, HOT, 0.45], [0.05, r * 0.6, HOT, 0.8],
  ];
  const rows = rings.map(([z, radius, color, heat], k) => {
    const [za, ra] = [rings[Math.max(0, k - 1)]![0], rings[Math.max(0, k - 1)]![1]];
    const [zb, rb] = [rings[Math.min(rings.length - 1, k + 1)]![0], rings[Math.min(rings.length - 1, k + 1)]![1]];
    const [out, along] = [za - zb, rb - ra];
    return Array.from({ length: SIDES + 1 }, (_, s) => {
      const a = (s / SIDES) * Math.PI * 2;
      const petal = k === 2 || k === 3 ? 0.78 + 0.22 * Math.abs(Math.sin(a * 7)) : 1;
      return b.vertex([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cz + z], unit([Math.cos(a) * out, Math.sin(a) * out, along]), [0, 0], [color[0] * petal, color[1] * petal, color[2] * petal], 0, heat);
    });
  });
  for (let k = 0; k + 1 < rows.length; k++) for (let s = 0; s < SIDES; s++) {
    b.triangle(rows[k]![s]!, rows[k + 1]![s]!, rows[k + 1]![s + 1]!);
    b.triangle(rows[k]![s]!, rows[k + 1]![s + 1]!, rows[k]![s + 1]!);
  }
  const middle = b.vertex([cx, cy, cz + 0.05], [0, 0, -1], [0, 0], HOT, 0, 1);
  const last = rows[rows.length - 1]!;
  for (let s = 0; s < SIDES; s++) b.triangle(middle, last[s]!, last[s + 1]!);
}

function foot(b: Builder, x: number, z: number, stance: number): void {
  const tall = stance - 0.012;
  b.box([x, -tall / 2, z], [0.012, tall, 0.014], [0.34, 0.35, 0.4]);
  b.box([x, -tall * 0.62, z + 0.012], [0.022, tall * 0.4, 0.012], STEEL);
  // A wheel on each side of the leg.
  for (const side of [-1, 1]) b.box([x + side * 0.013, -stance + 0.016, z], [0.012, 0.032, 0.034], [0.07, 0.07, 0.085]);
  b.box([x, -stance + 0.016, z - 0.004], [0.034, 0.008, 0.03], [0.3, 0.31, 0.36]);
}
