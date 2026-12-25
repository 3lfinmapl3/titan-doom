/**
 * The choreography of the opening cutscene: where everything is at a given
 * time. Both looks (pixel and painted) draw from this, so they always show the
 * same film. Lengths are in scene units: the picture is 270 high, `width` wide.
 */
import { clamp, lerp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { MOTHERSHIP } from './pixel/mothership';
import type { Point } from './pixel/PixelGrid';

export const SCENE_HEIGHT = 270;
/** Seconds: when the mothership's unit blows, and how long each shot lasts. */
export const BOOM_AT = 11;
export const REVEAL_SECONDS = 15.6;
export const CHASE_SECONDS = 6.5;
/** The last explosion of the chase starts here. */
export const CHASE_BLAST_AT = 5.7;
export const BARS = 20;
const PAN_SECONDS = 9.5;
/** The unit starts to fail this long before it goes. */
export const FAILING = 1.6;

export interface Debris {
  x: number;
  y: number;
  /** 0 far .. 1 near. */
  depth: number;
  near: boolean;
  size: number;
  angle: number;
  light: boolean;
  look: number;
  shape: readonly Point[];
}

/** The Falcon tumbling out of the blast. */
export interface FalconPose {
  x: number;
  y: number;
  /** Nose direction, radians, 0 = right. */
  heading: number;
  scale: number;
  /** Apparent wing width as it rolls, 0..1. */
  roll: number;
  /** Afterburner, 0..1. */
  thrust: number;
}

export interface Puff {
  x: number;
  y: number;
  radius: number;
  /** 0 new .. 1 gone. */
  age: number;
  /** Still on fire. */
  burning: boolean;
}

export interface Shot {
  head: Point;
  tail: Point;
  size: number;
}

// ---------------------------------------------------------------- the escape, simulated once

const STEP = 0.01;
/** Story time at which the ship is thrown clear, and when the pilot has it back. */
const THROWN = 0.1;
const CAUGHT = 0.8;
/** Where the pilot steers: right, slightly down, past the camera. */
const WAY_OUT = 0.3;
const PUFF_EVERY = 0.035;

/** Slow motion: real time around the blast, slow for the tumble, real time again for the getaway. */
const rate = (a: number): number => {
  const ease = (k: number): number => k * k * (3 - 2 * k);
  if (a < 0.3) return 1;
  if (a < 0.55) return lerp(1, 0.24, ease((a - 0.3) / 0.25));
  if (a < 3) return 0.24;
  return lerp(0.24, 1, ease(clamp((a - 3) / 0.7, 0, 1)));
};

const warp: number[] = [0];
for (let i = 1; i <= 600; i++) warp.push(warp[i - 1]! + rate(i * STEP) * STEP);
/** Story seconds passed `after` real seconds. */
export const storyTime = (after: number): number => warp[clamp(Math.round(after / STEP), 0, warp.length - 1)]!;

interface FlightStep extends FalconPose {
  vx: number;
  vy: number;
}
const flight: FlightStep[] = [];
{
  const s = { x: 0, y: 0, vx: 165, vy: -120, heading: 0.9, spin: 5.2 };
  for (let i = 0; i <= 400; i++) {
    const q = i * STEP;
    const control = clamp((q - CAUGHT) / 0.35, 0, 1);
    const thrust = control * control;
    // Thrown and spinning first; then the pilot pulls the nose round, a little too far, and settles.
    s.spin += (-s.spin * (1.1 + control * 6) + (WAY_OUT - wrap(s.heading)) * 26 * control) * STEP;
    s.heading += s.spin * STEP;
    // The hull bites once she is under control: sideways speed bleeds off, the engines push.
    const side = -s.vx * Math.sin(s.heading) + s.vy * Math.cos(s.heading);
    const grip = 5 * control;
    s.vx += (-s.vx * 0.9 * (1 - control) + side * Math.sin(s.heading) * grip + Math.cos(s.heading) * 620 * thrust) * STEP;
    s.vy += (-s.vy * 0.9 * (1 - control) - side * Math.cos(s.heading) * grip + Math.sin(s.heading) * 620 * thrust) * STEP;
    s.x += s.vx * STEP;
    s.y += s.vy * STEP;
    const rolling = Math.sin(q * 6.5) * 1.05 * Math.exp(-q * 0.9);
    // Before the pilot has it back, the engine only coughs.
    const cough = q < CAUGHT ? Math.max(0, Math.sin(q * 31) * Math.sin(q * 13)) * 0.35 : 0;
    flight.push({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, heading: s.heading, scale: 0.3 + q * 0.42 + q * q * 0.26, roll: Math.cos(rolling), thrust: Math.max(thrust, cough) });
  }
}

const flightAt = (q: number): FlightStep => flight[clamp(Math.round(q / STEP), 0, flight.length - 1)]!;

/** Nearest equivalent angle to 0. */
function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// ---------------------------------------------------------------- the film

export class OpeningFilm {
  private readonly pieces;

  constructor(readonly width: number) {
    const rng = new Rng(21);
    this.pieces = Array.from({ length: 58 }, () => {
      const depth = rng.next() ** 1.6;
      const size = lerp(1.6, 13, depth);
      const n = rng.int(5, 8);
      return {
        x: rng.range(0, width + 160), depth, size,
        // Near pieces keep to the top and bottom, clear of the mothership's face.
        y: depth > 0.45 ? (rng.chance(0.5) ? rng.range(26, 62) : rng.range(200, 250)) : rng.range(24, 246),
        spin: rng.range(-0.35, 0.35), phase: rng.range(0, 6), light: rng.chance(0.3), look: rng.int(0, 3),
        points: Array.from({ length: n }, (_, i) => [(i / n) * TAU, size * rng.range(0.45, 1.15)] as const),
      };
    });
  }

  /** 0..1 progress of the opening pan. */
  pan(t: number): number {
    const k = clamp(t / PAN_SECONDS, 0, 1);
    return k * k * (3 - 2 * k);
  }

  shake(t: number): Point {
    const after = t - BOOM_AT;
    const failing = clamp((t - BOOM_AT + FAILING) / FAILING, 0, 1);
    const force = after < 0 ? failing * failing * 0.8 : after < 1.6 ? (1.6 - after) ** 2 * 3 : 0;
    return [Math.sin(t * 71) * force, Math.cos(t * 57) * force];
  }

  /** Top-left corner of the mothership. */
  mothership(t: number): Point {
    const [jx, jy] = this.shake(t);
    const rest = this.width / 2 - MOTHERSHIP.width / 2 - 26;
    return [lerp(this.width + 60, rest, this.pan(t)) + jx, 26 + Math.sin(t * 0.5) * 2 + jy];
  }

  /** The unit that blows, in the picture. */
  unit(t: number): Point {
    const [x, y] = this.mothership(t);
    return [x + MOTHERSHIP.unit.x, y + MOTHERSHIP.unit.y];
  }

  debris(t: number): Debris[] {
    const span = this.width + 160;
    const pan = this.pan(t) * 260;
    return this.pieces.map((d) => {
      const x = ((((d.x - pan * lerp(0.4, 2.2, d.depth) + t * 2 * d.depth) % span) + span) % span) - 80;
      const angle = d.phase + t * d.spin;
      return { x, y: d.y, depth: d.depth, near: d.depth > 0.45, size: d.size, angle, light: d.light, look: d.look, shape: d.points.map(([a, r]): Point => [x + Math.cos(a + angle) * r, d.y + Math.sin(a + angle) * r]) };
    });
  }

  /** The thing nobody explains. */
  relic(t: number): { x: number; y: number; tilt: number } {
    return { x: this.width * 0.62 - this.pan(t) * 286, y: 96 + Math.sin(t * 0.6) * 3, tilt: Math.cos(t * 0.45) };
  }

  falcon(after: number): FalconPose | null {
    const q = storyTime(after) - THROWN;
    if (q <= 0) return null;
    const [ux, uy] = this.unit(BOOM_AT + 2);
    const p = flightAt(q);
    return { x: ux + p.x, y: uy + p.y, heading: p.heading, scale: p.scale, roll: p.roll, thrust: p.thrust };
  }

  /** What the Falcon leaves behind, oldest first: burning gas out of the blast, then smoke. */
  trail(after: number): Puff[] {
    const s = storyTime(after) - THROWN;
    const [ux, uy] = this.unit(BOOM_AT + 2);
    const out: Puff[] = [];
    for (let q = 0; q < Math.min(s, 1.5); q += PUFF_EVERY) {
      const p = flightAt(q);
      const age = (s - q) / (0.55 + q * 0.35);
      if (age >= 1) continue;
      const back = 20 * p.scale;
      const wobble = Math.sin(q * 90) * 2;
      out.push({
        x: ux + p.x - Math.cos(p.heading) * back + p.vx * 0.06 * age, y: uy + p.y - Math.sin(p.heading) * back + wobble + p.vy * 0.06 * age,
        radius: (5 + 9 * age) * (0.6 + p.scale * 0.7), age, burning: q < 0.42,
      });
    }
    return out;
  }

  // -------------------------------------------------------------- the chase

  /** Point the ships fly away from. */
  readonly vanishing = (): Point => [this.width / 2, 118];

  bug(i: 0 | 1, t: number): Point {
    const cx = this.width / 2;
    return i === 0 ? [cx - 98 + Math.sin(t * 1.9) * 14, 78 + Math.sin(t * 2.7) * 8] : [cx + 104 + Math.sin(t * 1.6 + 2) * 16, 70 + Math.cos(t * 2.3) * 9];
  }

  /** Front view of the Falcon, weaving. `bank` slants it into the turn. */
  runner(t: number): { x: number; y: number; bank: number } {
    return { x: this.width / 2 + Math.sin(t * 1.3) * 26 + Math.sin(t * 2.9) * 12, y: 172 + Math.sin(t * 2.1) * 7, bank: Math.cos(t * 1.3) * 0.13 + Math.cos(t * 2.9) * 0.12 };
  }

  /**
   * Alien fire in perspective: each bolt leaves a muzzle, passes close to the
   * Falcon and flies on past the camera, so it always leaves the picture.
   */
  shots(t: number): Shot[] {
    const [cx, cy] = this.vanishing();
    const out: Shot[] = [];
    for (let n = Math.max(0, Math.ceil((t - SHOT_SECONDS) / SHOT_EVERY)); n * SHOT_EVERY <= t; n++) {
      const fired = n * SHOT_EVERY;
      const z = 1 - ((t - fired) / SHOT_SECONDS) * (1 - SHOT_NEAREST);
      if (z < SHOT_NEAREST) continue;
      const rng = new Rng(n + 1);
      const from = this.bug((n % 2) as 0 | 1, fired);
      const ship = this.runner(fired + SHOT_SECONDS * 0.6);
      const missX = (rng.chance(0.5) ? 1 : -1) * rng.range(48, 95);
      const x0 = from[0] - cx;
      const y0 = from[1] + 4 - cy;
      const x1 = (ship.x + missX - cx) * SHIP_DEPTH;
      const y1 = (ship.y + rng.range(-22, 20) - cy) * SHIP_DEPTH;
      const at = (depth: number): Point => {
        const k = (1 - depth) / (1 - SHIP_DEPTH);
        return [cx + lerp(x0, x1, k) / depth, cy + lerp(y0, y1, k) / depth];
      };
      out.push({ head: at(z), tail: at(Math.min(1, z * 1.16 + 0.02)), size: 1.5 / z });
    }
    return out;
  }
}

/** Seconds between bolts in the chase. */
export const SHOT_EVERY = 0.34;
const SHOT_SECONDS = 0.7;
const SHOT_NEAREST = 0.03;
const SHIP_DEPTH = 0.42;
