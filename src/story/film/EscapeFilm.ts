/**
 * The opening of ACT I as one unbroken shot. The camera drops out of the dark
 * and skims the Titan's hull towards its head. The hull bursts, the Falcon is
 * thrown out, the pilot catches her, and the camera falls in behind for the
 * chase. Her salvo turns round and takes the last hunter apart in slow motion,
 * right in front of the lens, which goes through the fire. Then it climbs until it looks straight down, which is the view the
 * mission is played in: the mission starts on the film's last frame.
 *
 * Everything is simulated once, in small steps, and then only looked up, so the
 * film is the same every time and any moment of it can be drawn. Engine-free.
 */
import { keyed, smooth, type Keys } from '../../core/ease';
import { angleDiff, approach, clamp, lerp } from '../../core/math';
import { Rng } from '../../core/rng';
import { FOCAL, type Attitude, type Lens, type V3 } from './Lens';

/** Seconds: the hull bursts, the chase begins, the last frame. The music is written to the first. */
export const BOOM_AT = 11;
export const CHASE_AT = 15.4;
export const ESCAPE_SECONDS = 26;
/** The hull trembles this long before it bursts. */
export const FAILING = 1.7;
/** Units one copy of the hull painting covers. */
export const TITAN_TILE = 2300;
/** The trench runs through the middle of the painting. */
const TRENCH = TITAN_TILE * 0.49;
export const WOUND = { x: TRENCH, y: 0, z: 0, size: 1650 } as const;

/** How the film ends and the mission begins: speed up the screen, height of the ship and of the lens over the hull. */
const ZOOM = 1.32;
export const HANDOVER = { speed: 228, ship: 480, zoom: ZOOM, lens: 480 + FOCAL / ZOOM } as const;

const STEP = 0.01;
const FALCON_LENGTH = 86;

// ---------------------------------------------------------------- time

/** Slow motion: real time around the blast, slow for the tumble, real time again for the getaway. */
const rate = (after: number): number => keyed(after, [[0.3, 1], [0.6, 0.27], [2.9, 0.27], [3.7, 1]]);

// ---------------------------------------------------------------- the plan (film seconds)

const SKIM_SPEED: Keys = [[0, 760], [9.4, 640], [12.2, 60], [14, 40]];
const LENS_HEIGHT: Keys = [[0, 1500], [6.2, 250], [9, 200], [11, 230], [13.2, 330]];
const LENS_PITCH: Keys = [[0, 0.62], [6.4, 1.36], [10.6, 1.36], [12.4, 1.42], [14, 1.36]];
/** Once it follows the ship: how far behind and above, and how far over the ship it looks. */
const BACK: Keys = [[12, 620], [16, 455], [20.4, 460], [25.2, 0]];
const OVER: Keys = [[12, 190], [16, 215], [20.4, 240], [25.4, HANDOVER.lens - HANDOVER.ship]];
const LOOK_UP: Keys = [[14, 0.05], [16, 0.09], [20.4, 0.08], [24, 0]];
const FOLLOW: Keys = [[12.9, 0], [15.3, 1]];

const FALCON_SPEED: Keys = [[13, 380], [15.6, 900], [20.6, 980], [25.2, HANDOVER.speed]];
const FALCON_HEIGHT: Keys = [[13.4, 330], [15.6, 185], [20.2, 175], [24.8, HANDOVER.ship]];
const WEAVE: Keys = [[15, 0], [16.4, 1], [20.6, 1], [23, 0]];
/** The pilot has her back. */
export const CAUGHT_AT = 13.9;
/** The same in story seconds. */
const CAUGHT = 0.95;

export interface FalconPose extends V3, Attitude {
  /** Afterburner, 0..1. */
  thrust: number;
  /** Story seconds since she was thrown clear. */
  age: number;
}

/** The end of the last hunter, in the film's own seconds: the salvo leaves her, turns round and hits. */
export const SALVO_AT = 21.1;
export const HIT_AT = 21.9;
const ROCKETS = 9;
/** Slow motion around it, over seconds on screen. */
const SLOWED: Keys = [[21.25, 1], [21.65, 0.27], [24.7, 0.27], [25.5, 1]];

export interface Rocket {
  from: number;
  until: number;
  side: number;
  spread: number;
}

export interface Hunter extends V3, Attitude {
  id: number;
}

export interface Bolt {
  from: number;
  until: number;
  at: V3;
  v: V3;
  /** Fired by a gun on the hull. */
  flak: boolean;
}

export interface Burst {
  from: number;
  seconds: number;
  at: V3;
  radius: number;
  rise: number;
  /** Carried along to the north, units a second. */
  drift?: number;
  /** Burns thick even right in front of the lens. */
  thick?: boolean;
}

export interface Chunk extends V3 {
  size: number;
  look: number;
  turn: Attitude;
}

export interface Tower {
  x: number;
  y: number;
  size: number;
  gun: boolean;
}

interface Frame {
  falcon: FalconPose;
  lens: Lens;
  /** Story seconds since the blast. */
  story: number;
}

// ---------------------------------------------------------------- the film

export class EscapeFilm {
  readonly towers: readonly Tower[];
  readonly bolts: readonly Bolt[];
  readonly bursts: readonly Burst[];
  private readonly frames: Frame[] = [];
  private readonly chunks_: { v: V3; spin: V3; size: number; look: number; from: V3 }[];
  /** When each hunter goes down. */
  private readonly ends = [18.9, 20.4, HIT_AT] as const;
  readonly rockets: readonly Rocket[] = Array.from({ length: ROCKETS }, (_, i) => ({
    from: SALVO_AT + i * 0.028, until: HIT_AT + (i % 3) * 0.03 - 0.02, side: i % 2 ? 1 : -1, spread: Math.floor(i / 2) / 4,
  }));
  /** The film's own second at every hundredth of a second on screen. */
  private readonly clock_: number[] = [];

  constructor() {
    for (let t = 0, own = 0; own <= ESCAPE_SECONDS; t += STEP) {
      this.clock_.push(own);
      own += keyed(t, SLOWED) * STEP;
    }
    this.simulate();
    const rng = new Rng(21);
    this.towers = Array.from({ length: 96 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const size = rng.range(170, 520);
      return { x: TRENCH + side * (330 + size * 0.2 + rng.next() ** 1.5 * 900), y: 8200 - i * 205 + rng.range(-80, 80), size, gun: size < 260 };
    }).filter((t) => Math.hypot(t.x - WOUND.x, t.y - WOUND.y) > WOUND.size * 0.5);
    this.chunks_ = Array.from({ length: 46 }, () => {
      const a = rng.range(0, Math.PI * 2);
      const out = rng.range(40, 520);
      return {
        from: { x: WOUND.x + Math.cos(a) * 160, y: WOUND.y + Math.sin(a) * 160, z: 10 }, v: { x: Math.cos(a) * out, y: Math.sin(a) * out + 60, z: rng.range(130, 720) },
        spin: { x: rng.range(-3, 3), y: rng.range(-3, 3), z: rng.range(-2, 2) }, size: 16 + rng.next() ** 3 * 190, look: rng.int(0, 4),
      };
    });
    this.bolts = this.aim(rng);
    this.bursts = this.fires(rng);
  }

  /** How long it takes on screen, with the slow motion around the last hunter. */
  get seconds(): number {
    return (this.clock_.length - 1) * STEP;
  }

  /** The film's own time at a second on screen. Everything else here is asked in the film's own time. */
  clock(shown: number): number {
    const x = clamp(shown / STEP, 0, this.clock_.length - 1);
    const i = Math.min(this.clock_.length - 2, Math.floor(x));
    return x >= this.clock_.length - 1 ? ESCAPE_SECONDS : lerp(this.clock_[i]!, this.clock_[i + 1]!, x - i);
  }

  /** When a moment of the film is on screen. */
  shownAt(own: number): number {
    const i = this.clock_.findIndex((c) => c >= own);
    return (i < 0 ? this.clock_.length - 1 : i) * STEP;
  }

  /** Where the last hunter is hit. */
  get lastStand(): V3 {
    return this.hunterAt(2, HIT_AT);
  }

  /** Rockets leave her sides, swing out and come back over her. */
  rocketAt(r: Rocket, t: number): V3 {
    const k = clamp((t - r.from) / (r.until - r.from), 0, 1);
    const ship = this.at(t, (f) => f.falcon, blendAll);
    const now = this.at(HIT_AT, (f) => f.falcon, blendAll);
    const prey = this.hunterAt(2, HIT_AT);
    const from = { x: r.side * 16, y: 0, z: 0 };
    const out = { x: r.side * (150 + r.spread * 170), y: -230 - r.spread * 90, z: 30 + r.spread * 70 };
    const over = { x: r.side * (190 + r.spread * 120), y: 60, z: 150 + r.spread * 110 };
    const to = { x: prey.x - now.x, y: prey.y - now.y, z: prey.z - now.z };
    const q = 1 - k;
    const curve = (key: 'x' | 'y' | 'z'): number => q ** 3 * from[key] + 3 * q * q * k * out[key] + 3 * q * k * k * over[key] + k ** 3 * to[key];
    return { x: ship.x + curve('x'), y: ship.y + curve('y'), z: ship.z + curve('z') };
  }

  /** The state at a moment, between two simulated steps. */
  private at<T>(t: number, pick: (f: Frame) => T, mix: (a: T, b: T, k: number) => T): T {
    const x = clamp(t / STEP, 0, this.frames.length - 1);
    const i = Math.min(this.frames.length - 2, Math.floor(x));
    return mix(pick(this.frames[i]!), pick(this.frames[i + 1]!), x - i);
  }

  lens(t: number): Lens {
    const lens = this.at(t, (f) => f.lens, blendAll);
    const failing = clamp((t - BOOM_AT + FAILING) / FAILING, 0, 1);
    const after = t - BOOM_AT;
    const force = after < 0 ? failing ** 2 * 7 : after < 1.7 ? (1.7 - after) ** 2 * 15 : 0;
    const flying = keyed(t, [[15, 0], [16, 2.4], [20.5, 3], [23, 0]]);
    return { ...lens, shiftX: Math.sin(t * 71) * (force + flying), shiftY: Math.cos(t * 57) * (force + flying) };
  }

  /** Null until she is thrown clear. */
  falcon(t: number): FalconPose | null {
    return t <= BOOM_AT ? null : this.at(t, (f) => f.falcon, blendAll);
  }

  /** Where on the hull the film leaves her. */
  get exit(): { x: number; y: number } {
    const { x, y } = this.frames[this.frames.length - 1]!.falcon;
    return { x, y };
  }

  /** Story seconds since the blast; slower than real ones during the tumble. */
  story(t: number): number {
    return this.at(t, (f) => f.story, lerp);
  }

  /** The film second at which that many story seconds have passed since the blast. */
  when(story: number): number {
    let lo = BOOM_AT / STEP;
    let hi = this.frames.length - 1;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (this.frames[mid]!.story < story) lo = mid;
      else hi = mid;
    }
    return hi * STEP;
  }

  hunters(t: number): Hunter[] {
    if (t < CHASE_AT - 0.4) return [];
    return this.ends.flatMap((end, id) => {
      if (t >= end) return [];
      const p = this.hunterAt(id, t);
      const q = this.hunterAt(id, t + 0.05);
      const r = this.hunterAt(id, t + 0.1);
      const v = { x: (q.x - p.x) / 0.05, y: (q.y - p.y) / 0.05, z: (q.z - p.z) / 0.05 };
      const ax = (r.x - 2 * q.x + p.x) / 0.0025;
      return [{ ...p, id, heading: Math.atan2(v.y, v.x), climb: Math.atan2(v.z, Math.abs(v.y)), roll: clamp(ax / 1700, -1, 1) }];
    });
  }

  chunks(t: number): Chunk[] {
    const s = this.story(t);
    if (t <= BOOM_AT) return [];
    return this.chunks_.map((c) => ({
      x: c.from.x + c.v.x * s, y: c.from.y + c.v.y * s, z: c.from.z + c.v.z * s, size: c.size, look: c.look,
      turn: { heading: c.spin.z * s * 2, climb: c.spin.x * s * 2, roll: c.spin.y * s * 2 },
    }));
  }

  // -------------------------------------------------------------- simulation

  private simulate(): void {
    const n = Math.ceil(ESCAPE_SECONDS / STEP);
    // The skim is laid out backwards from where the lens must be when the hull goes.
    let y = 1650;
    for (let i = 0; i < BOOM_AT / STEP; i++) y += keyed(i * STEP, SKIM_SPEED) * STEP;
    const lens: V3 = { x: TRENCH, y, z: keyed(0, LENS_HEIGHT) };
    const f = { x: WOUND.x, y: WOUND.y, z: -60, vx: 60, vy: 230, vz: 430, bank: 0, heading: 0.9, climb: 0.5, roll: 0.3, spinH: 4.1, spinC: 2.4, spinR: 5.4, thrust: 0 };
    let story = 0;
    for (let i = 0; i <= n; i++) {
      const t = i * STEP;
      const after = t - BOOM_AT;
      if (after > 0) {
        const dt = STEP * rate(after);
        story += dt;
        this.fly(f, t, story, dt);
      }

      const w = keyed(t, FOLLOW);
      const back = keyed(t, BACK);
      const over = keyed(t, OVER);
      const push = STEP * rate(Math.max(0, after));
      lens.y += lerp(-keyed(t, SKIM_SPEED) * STEP, f.vy * push, w);
      lens.x += f.vx * push * w * 0.8;
      const pull = w * 4.5;
      lens.y = approach(lens.y, f.y + back, pull, STEP);
      lens.x = approach(lens.x, f.x, pull, STEP);
      lens.z = lerp(keyed(t, LENS_HEIGHT), approach(lens.z, f.z + over, 6, STEP), w);
      // Near the end the ease-out is over and the ship sits exactly in the middle.
      const settle = keyed(t, [[24, 0], [25.6, 1]]);
      const eye = { x: lerp(lens.x, f.x, settle), y: lerp(lens.y, f.y + back, settle), z: lerp(lens.z, f.z + over, settle) };
      Object.assign(lens, eye);
      const pitch = lerp(keyed(t, LENS_PITCH), Math.atan2(Math.max(0, lens.y - f.y), Math.max(1, lens.z - f.z)) + keyed(t, LOOK_UP), w);
      this.frames.push({
        story,
        falcon: { x: f.x, y: f.y, z: f.z, heading: f.heading, climb: f.climb, roll: f.roll, thrust: f.thrust, age: story },
        lens: { ...eye, pitch, roll: -f.bank * 0.13 * (1 - settle), focal: FOCAL, shiftX: 0, shiftY: 0 },
      });
    }
  }

  /** One step of the Falcon: thrown and spinning, then the pilot takes over. */
  private fly(f: { x: number; y: number; z: number; vx: number; vy: number; vz: number; heading: number; climb: number; roll: number; bank: number; spinH: number; spinC: number; spinR: number; thrust: number }, t: number, story: number, dt: number): void {
    const control = smooth((story - CAUGHT) / 0.45);
    const speed = keyed(t, FALCON_SPEED);
    const q = t - CHASE_AT;
    const weave = keyed(t, WEAVE);
    const wantX = WOUND.x + (Math.sin(q * 1.5) * 170 + Math.sin(q * 2.7) * 60) * weave;
    const want = { x: clamp((wantX - f.x) * 2.6, -520, 520), y: -speed, z: clamp((keyed(t, FALCON_HEIGHT) - f.z) * 2, -330, 330) };
    const grip = 3.2 * control;
    const ax = (want.x - f.vx) * grip;
    // Nothing slows a tumbling ship out here but the gas around her.
    const gas = 0.45 * (1 - control);
    f.vx += (ax - f.vx * gas) * dt;
    f.vy += ((want.y - f.vy) * grip * 0.7 - f.vy * gas) * dt;
    f.vz += ((want.z - f.vz) * grip - f.vz * gas) * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    // Her spin dies as the thrusters bite; the nose swings past the way out and back.
    const calm = Math.exp(-(0.35 + control * 6.5) * dt);
    f.spinH = f.spinH * calm + angleDiff(f.heading, -Math.PI / 2 + clamp(f.vx / Math.max(300, speed), -0.5, 0.5) * control) * 30 * control * dt;
    f.spinC = f.spinC * calm + angleDiff(f.climb, clamp(f.vz / Math.max(400, speed), -0.5, 0.5)) * 30 * control * dt;
    const lean = clamp(ax / 1500, -1.15, 1.15) * control;
    f.bank = approach(f.bank, lean, 3, dt);
    f.spinR = f.spinR * calm + angleDiff(f.roll, lean) * 34 * control * dt;
    f.heading += f.spinH * dt;
    f.climb += f.spinC * dt;
    f.roll += f.spinR * dt;
    // Until she is caught, the engine only coughs.
    const cough = Math.max(0, Math.sin(story * 31) * Math.sin(story * 13)) * 0.4;
    f.thrust = lerp(cough, keyed(t, [[13, 1], [20.6, 1], [24.5, 0.45]]), control);
  }

  // -------------------------------------------------------------- the hunt

  /** Hunters come over the lens from behind and copy the Falcon's moves, a moment late. */
  private hunterAt(id: number, t: number): V3 {
    const lead = this.at(t - 0.3 - id * 0.12, (f) => f.falcon, blendAll);
    const now = this.at(t, (f) => f.falcon, blendAll);
    const back = keyed(t, [[CHASE_AT - 0.4, 1150 + id * 160], [17.2, 170 + id * 45], [20.6, 130 + id * 40]]);
    // They swing in from both sides and past the lens, never through it.
    const side = [-165, 185, 60][id]! * keyed(t, [[16, 2.6], [18, 1]]);
    const p = { x: lead.x + side + Math.sin(t * 1.9 + id * 2) * 26, y: now.y + back, z: lead.z + [30, 5, 95][id]! + Math.sin(t * 2.6 + id) * 14 };
    if (id < 2) return p;
    // The last one closes in for the kill, right in front of the lens.
    const lens = this.at(t, (f) => f.lens, blendAll);
    const near = { x: lens.x + 62, y: lens.y - Math.sin(lens.pitch) * 270, z: lens.z - Math.cos(lens.pitch) * 270 + 12 };
    return blendAll(p, near, keyed(t, [[20.5, 0], [HIT_AT - 0.1, 1]]));
  }

  private aim(rng: Rng): Bolt[] {
    const out: Bolt[] = [];
    // The hunters' shots go past the Falcon and end in the hull.
    for (let i = 0, t = CHASE_AT + 0.8; t < 21.4; t += 0.24, i++) {
      const id = i % 3;
      if (t > this.ends[id]! - 0.1) continue;
      const at = this.hunterAt(id, t);
      const ship = this.at(t + 0.25, (f) => f.falcon, blendAll);
      const miss = (rng.chance(0.5) ? 1 : -1) * rng.range(55, 130);
      const reach = at.y - ship.y;
      const flight = Math.max(0.12, reach / 1500);
      const v = { x: (ship.x + miss - at.x) / flight, y: -reach / flight - 900, z: (ship.z - 20 - at.z) / flight - 90 };
      const down = v.z < -40 ? at.z / -v.z : 9;
      out.push({ from: t, until: t + Math.min(0.85, down), at, v, flak: false });
    }
    // Guns on the hull fire up across her path.
    for (let i = 0; i < 22; i++) {
      const t = CHASE_AT + 0.3 + i * 0.27;
      const ship = this.at(t + 0.55, (f) => f.falcon, blendAll);
      const side = i % 2 ? 1 : -1;
      const at = { x: ship.x + side * rng.range(260, 560), y: ship.y - rng.range(20, 330), z: 15 };
      out.push({ from: t, until: t + 1.4, at, v: { x: -side * rng.range(260, 620), y: rng.range(-60, 90), z: rng.range(420, 700) }, flak: true });
    }
    return out;
  }

  private fires(rng: Rng): Burst[] {
    const out: Burst[] = [];
    for (let i = 0; i < 8; i++) {
      const a = rng.range(0, 6.28);
      const d = rng.range(60, 420);
      out.push({ from: BOOM_AT - FAILING + 0.15 + i * 0.19, seconds: 0.9, at: { x: WOUND.x + Math.cos(a) * d, y: WOUND.y + Math.sin(a) * d, z: 10 }, radius: 45 + i * 12, rise: 70 });
    }
    for (const b of this.bolts) if (!b.flak && b.until - b.from < 0.84) out.push({ from: b.until, seconds: 0.7, at: end(b), radius: 34, rise: 30 });
    this.ends.forEach((t, id) => {
      const at = this.hunterAt(id, t);
      if (id < 2) out.push({ from: t, seconds: 1.5, at, radius: 105, rise: 0 });
      // Nothing is left of the last one, and the camera goes straight through the fire.
      else for (const [late, x, z, radius] of [[0, 0, 0, 250], [0.05, -120, 40, 150], [0.09, 130, 20, 160]] as const) {
        out.push({ from: t + late, seconds: 1.15, at: { x: at.x + x, y: at.y, z: at.z + z }, radius, rise: 60, drift: 420, thick: true });
      }
    });
    return out;
  }
}

export const FALCON_SIZE = FALCON_LENGTH;
export const end = (b: Bolt): V3 => boltAt(b, b.until);
export const boltAt = (b: Bolt, t: number): V3 => ({ x: b.at.x + b.v.x * (t - b.from), y: b.at.y + b.v.y * (t - b.from), z: b.at.z + b.v.z * (t - b.from) });

/** Mixes two records of numbers. */
function blendAll<T extends object>(a: T, b: T, k: number): T {
  const out = { ...a } as Record<string, number>;
  for (const key of Object.keys(out)) out[key] = lerp(out[key]!, (b as Record<string, number>)[key]!, k);
  return out as T;
}
