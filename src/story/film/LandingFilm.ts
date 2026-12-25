/**
 * The end of ACT I: the ship is guided home. It begins on the picture the
 * mission is showing, wherever that points. The camera swings in behind the
 * Falcon and sinks until the station lies ahead to the horizon. Beacons lead
 * her in, two patrol ships fall in beside her, she comes in low over the deck,
 * and the camera climbs to look straight down as she settles on her pad.
 *
 * Its space has the pad due north of the start. Simulated once, then looked up,
 * like the opening. Engine-free.
 */
import { keyed, smooth, type Keys } from '../../core/ease';
import { angleDiff, approach, clamp, lerp } from '../../core/math';
import { Rng } from '../../core/rng';
import { FOCAL, type Attitude, type Lens, type V3 } from './Lens';

export const TOUCHDOWN_AT = 17.2;
/** The film is over once she has settled; the picture stays up while it darkens. */
export const LANDING_SECONDS = 19.2;
export const STATION_TILE = 2600;

const STEP = 0.02;
const SPEED: Keys = [[0, 228], [3.2, 640], [9.5, 640], [13.6, 250], [16.6, 26], [TOUCHDOWN_AT, 0]];
const HEIGHT: Keys = [[0, 430], [5, 330], [9.5, 210], [14, 70], [TOUCHDOWN_AT, 9]];
/** The lens: how far behind and over the ship, and how far it looks up from her. */
const BACK: Keys = [[0.4, 0], [4.2, 560], [10.6, 540], [16, 0]];
const LOOK_UP: Keys = [[1, 0], [4.4, 0.24], [10, 0.2], [14.5, 0]];

/** What the mission shows as the film takes over. */
export interface Approach {
  /** Direction to the base, and the ship's own, radians. */
  bearing: number;
  heading: number;
  zoom: number;
  /** The ship's place in the picture, in pixels from its middle. */
  offset: { x: number; y: number };
}

/** The landing bay: the painting's middle and size, and the pad and the runway lamps in it. */
export interface Bay {
  x: number;
  y: number;
  w: number;
  h: number;
  padRadius: number;
  lampX: number;
  /** Runway lamps from here to there (y). */
  from: number;
  to: number;
  gate: number;
}

export interface Craft extends V3, Attitude {
  /** Which picture of the traffic sheet, and its length. */
  kind: number;
  size: number;
}

interface Frame {
  ship: V3 & Attitude & { thrust: number };
  lens: Lens;
}

export class LandingFilm {
  readonly bay: Bay;
  /** The station's south edge, where its plating begins. */
  readonly edge: number;
  /** Beacons floating along the way in, in pairs, nearest first. */
  readonly beacons: readonly V3[];
  /** Far-off traffic: points of light running along the station's streets. */
  readonly lanes: readonly { x: number; y: number; along: 'x' | 'y'; speed: number; phase: number; warm: boolean }[];
  private readonly frames: Frame[] = [];

  constructor(private readonly start: Approach) {
    let length = 0;
    for (let t = 0; t < LANDING_SECONDS; t += STEP) length += keyed(t, SPEED) * STEP;
    // Everything is placed from the pad, in shares of the painting.
    const w = 2150;
    const h = 3820;
    const at = (share: number): number => -length + (share - 0.2145) * h;
    this.bay = { x: 0, y: at(0.5), w, h, padRadius: 172, lampX: 212, from: at(0.86), to: at(0.27), gate: at(0.12) };
    this.edge = at(0.8);
    const south = at(0.96);
    this.beacons = Array.from({ length: 14 }, (_, i) => {
      const y = south + 260 + Math.floor(i / 2) * 430;
      return { x: (i % 2 ? 1 : -1) * 300, y, z: 60 + Math.floor(i / 2) * 26 };
    });
    const rng = new Rng(8);
    this.lanes = Array.from({ length: 70 }, (_, i) => ({
      x: rng.range(-7000, 7000), y: this.edge - rng.range(300, 8500), along: i % 3 ? 'x' : 'y', speed: rng.range(90, 260) * (rng.chance(0.5) ? 1 : -1), phase: rng.next(), warm: rng.chance(0.5),
    }));
    this.simulate();
  }

  ship(t: number): Frame['ship'] {
    return this.at(t, (f) => f.ship);
  }

  lens(t: number): Lens {
    return this.at(t, (f) => f.lens);
  }

  /** How far beacon or lamp `i` of `n` is lit: light runs towards the pad, over and over. */
  lit(t: number, i: number, n: number): number {
    const wave = (((t * 0.9 - i / n) % 1) + 1) % 1;
    return 0.22 + 0.78 * Math.max(0, 1 - wave * 4.5);
  }

  craft(t: number): Craft[] {
    const ship = this.ship(t);
    const north = -Math.PI / 2;
    const out: Craft[] = [];
    // Two patrol ships come up on either side, see her in, and turn away over the deck.
    for (const side of [-1, 1]) {
      const join = keyed(t, [[2.6, 0], [6, 1]]);
      const leave = Math.max(0, t - 10.4 - (side > 0 ? 0.35 : 0));
      const away = leave ** 2;
      const s = this.at(t - 0.25, (f) => f.ship);
      out.push({
        kind: 2, size: 120, x: s.x + side * (lerp(620, 190, join) + away * 150), y: lerp(ship.y + 900, ship.y + 55, join) - leave * 210, z: ship.z + 26 + away * 42 + Math.sin(t * 1.4 + side) * 6,
        heading: north + side * Math.min(0.9, leave * 0.5), climb: Math.min(0.35, leave * 0.2), roll: side * (Math.min(0.85, leave * 0.9) - (1 - join) * 0.45),
      });
    }
    // Traffic with business of its own.
    const line = (kind: number, size: number, from: V3, v: V3, since = 0): void => {
      const q = t - since;
      out.push({ kind, size, x: from.x + v.x * q, y: from.y + v.y * q, z: from.z + v.z * q, heading: Math.atan2(v.y, v.x), climb: 0, roll: 0 });
    };
    line(0, 620, { x: -2600, y: this.edge + 250, z: 330 }, { x: 140, y: -22, z: 0 });
    line(1, 430, { x: 900, y: this.edge - 1700, z: 120 }, { x: 60, y: 330, z: 34 }, 3);
    line(0, 560, { x: 4200, y: this.edge - 2600, z: 520 }, { x: -110, y: 0, z: 0 });
    line(5, 130, { x: -1500, y: this.edge - 3200, z: 260 }, { x: 420, y: 260, z: 0 }, 4);
    line(4, 230, { x: 2100, y: this.edge - 300, z: 210 }, { x: 55, y: -120, z: 0 });
    line(1, 380, { x: -3600, y: this.edge - 3900, z: 420 }, { x: 110, y: -60, z: 0 });
    // Repair drones wait by the pad and close in once she is down.
    for (let i = 0; i < 3; i++) {
      const a = -2.4 + i * 2.1 + Math.sin(t * 0.5 + i) * 0.12;
      const r = keyed(t, [[TOUCHDOWN_AT - 1, 330], [TOUCHDOWN_AT + 1.8, 150]]);
      out.push({ kind: 3, size: 52, x: this.bay.x + Math.cos(a) * r, y: this.pad + Math.sin(a) * r, z: 70 + Math.sin(t * 2 + i * 2) * 8, heading: a + Math.PI, climb: 0, roll: 0 });
    }
    return out;
  }

  get pad(): number {
    return this.frames[this.frames.length - 1]!.ship.y;
  }

  private at<T extends object>(t: number, pick: (f: Frame) => T): T {
    const x = clamp(t / STEP, 0, this.frames.length - 1);
    const i = Math.min(this.frames.length - 2, Math.floor(x));
    const a = pick(this.frames[i]!) as Record<string, number>;
    const b = pick(this.frames[i + 1]!) as Record<string, number>;
    return Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k]!, b[k]!, x - i)])) as T;
  }

  private simulate(): void {
    const { bearing, heading, zoom, offset } = this.start;
    const swing = angleDiff(-Math.PI / 2, bearing);
    const off = angleDiff(bearing, heading);
    const over: Keys = [[0, FOCAL / zoom], [4.2, 235], [10.6, 225], [16, 640], [LANDING_SECONDS, 560]];
    let y = 0;
    let z = HEIGHT[0]![1];
    for (let i = 0; i <= LANDING_SECONDS / STEP; i++) {
      const t = i * STEP;
      const speed = keyed(t, SPEED);
      y -= speed * STEP;
      z = approach(z, keyed(t, HEIGHT), 4, STEP);
      const free = 1 - smooth(t / 2.4);
      // She rides the beacons in with small corrections, and holds still over the pad.
      const x = Math.sin(t * 0.9) * 14 * smooth(t / 3) * (1 - smooth((t - 12) / 3));
      const back = keyed(t, BACK);
      const high = keyed(t, over);
      this.frames.push({
        ship: { x, y, z, heading: -Math.PI / 2 + off * free, climb: keyed(t, [[2, 0], [5, -0.07], [12, -0.05], [15, 0]]), roll: Math.cos(t * 0.9) * 0.1 * smooth(t / 3) * (1 - smooth((t - 11) / 3)), thrust: keyed(t, [[0, 0.5], [3, 0.95], [9.5, 0.8], [13, 0.3], [16.5, 0.22], [TOUCHDOWN_AT + 0.5, 0]]) },
        lens: {
          x, y: y + back, z: z + high, pitch: Math.atan2(back, high) + keyed(t, LOOK_UP), roll: swing * (1 - smooth(t / 3.2)), focal: FOCAL, shiftX: offset.x * free, shiftY: offset.y * free,
        },
      });
    }
  }
}
