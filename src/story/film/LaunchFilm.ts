/**
 * The way out, between the hangar and mission 2: the Falcon shoots out of the
 * bay low over the runway, drops over the station's edge into open space, dives
 * through the hollow wreck of a giant ship, and as she bursts out the camera
 * climbs until it looks straight down on her: the mission's first picture.
 *
 * She flies north all the way, out of the hangar gate at y = 0. Simulated once,
 * then looked up. Engine-free.
 */
import { SHIPS } from '../../config/ships';
import { keyed, smooth, type Keys } from '../../core/ease';
import { approach, clamp, TAU } from '../../core/math';
import { Rng } from '../../core/rng';
import { between } from './frames';
import { FOCAL, type Attitude, type Lens, type V3 } from './Lens';

export const LAUNCH_SECONDS = 16.5;
/** Over the station's edge, into the wreck, through its narrowest ring, and out again. */
export const EDGE_AT = 2.9;
export const DIVE_AT = 7.2;
export const SQUEEZE_AT = 10.2;
export const OUT_AT = 12.6;
/** How the film ends and the mission begins. */
export const LAUNCH_HANDOVER = { speed: SHIPS.falcon.speed, zoom: 1.32 } as const;

/** Height of the wreck's middle over its floor, the size of its rings, and the size of the narrow one. */
export const WRECK = { middle: 330, ring: 1080, squeeze: 640, every: 285, floor: 400 } as const;

const STEP = 0.02;
const SPEED: Keys = [[0, 620], [1.3, 1150], [5, 1000], [8, 1180], [OUT_AT, 1180], [15.9, LAUNCH_HANDOVER.speed]];
const HEIGHT: Keys = [[0, 40], [1.6, 56], [EDGE_AT, 100], [4.1, -30], [5.7, 250], [DIVE_AT, WRECK.middle], [OUT_AT, WRECK.middle], [15.5, 430]];
const SIDE: Keys = [
  [2.6, 0], [4.2, 270], [5.8, -90], [DIVE_AT, 0], [8.2, 95], [9.2, -95], [SQUEEZE_AT - 0.1, 0], [SQUEEZE_AT + 0.2, 0], [11.2, 80], [12.2, -30], [14, 0],
];
/** On her edge through the narrow ring, and once around for the joy of it on the way out. */
const EDGEWISE: Keys = [[SQUEEZE_AT - 0.65, 0], [SQUEEZE_AT - 0.15, 1.45], [SQUEEZE_AT + 0.15, 1.45], [SQUEEZE_AT + 0.7, 0]];
const BARREL: Keys = [[OUT_AT + 0.15, 0], [OUT_AT + 1.35, TAU]];
const BACK: Keys = [[0, 290], [EDGE_AT, 400], [DIVE_AT, 430], [OUT_AT + 0.3, 430], [15.7, 0]];
const OVER: Keys = [[0, 90], [EDGE_AT, 125], [DIVE_AT, 92], [OUT_AT + 0.3, 92], [15.9, FOCAL / LAUNCH_HANDOVER.zoom]];
const LOOK_UP: Keys = [[0, 0.1], [EDGE_AT, 0.2], [DIVE_AT, 0.14], [OUT_AT, 0.14], [14.4, 0]];
const SHAKE: Keys = [[0, 13], [1.2, 5], [EDGE_AT + 0.4, 0], [DIVE_AT - 0.2, 0], [DIVE_AT + 0.4, 5], [OUT_AT, 6], [OUT_AT + 0.8, 0]];

interface Frame {
  ship: V3 & Attitude & { thrust: number };
  lens: Lens;
}

export interface Ring extends V3 {
  kind: 1 | 2;
  size: number;
  angle: number;
}

export interface Rock extends V3 {
  size: number;
  look: number;
  spin: number;
}

/** A torn cable that spits sparks: where, and when it starts. */
export interface Short extends V3 {
  from: number;
}

export class LaunchFilm {
  /** The runway: the bay's painting turned round, so its open end lies ahead. */
  readonly bay: { x: number; y: number; w: number; h: number; lampX: number; from: number; to: number };
  /** Where the station ends, and the two ends of the wreck (y). */
  readonly edge: number;
  readonly mouth: number;
  readonly exit: number;
  readonly rings: readonly Ring[];
  readonly rocks: readonly Rock[];
  readonly shorts: readonly Short[];
  private readonly frames: Frame[] = [];

  constructor() {
    this.simulate();
    const at = (t: number): number => this.ship(t).y;
    this.edge = at(EDGE_AT);
    this.mouth = at(DIVE_AT);
    this.exit = at(OUT_AT);
    // In the painting the gate is at 0.12 of its height, the station's edge at 0.8.
    const h = -this.edge / 0.68;
    const share = (s: number): number => -(s - 0.12) * h;
    this.bay = { x: 0, y: share(0.5), w: h * 0.563, h: -h, lampX: h * 0.0555, from: share(0.24), to: share(0.86) };

    const rng = new Rng(21);
    const squeeze = at(SQUEEZE_AT);
    const rings: Ring[] = [{ x: 0, y: squeeze, z: WRECK.middle, kind: 2, size: WRECK.squeeze, angle: 0.4 }];
    for (let y = this.mouth - 200; y > this.exit; y -= WRECK.every) {
      rings.push({ x: rng.range(-25, 25), y, z: WRECK.middle + rng.range(-20, 20), kind: rng.chance(0.6) ? 1 : 2, size: WRECK.ring * rng.range(0.97, 1.1), angle: rng.range(0, TAU) });
    }
    this.rings = rings;
    this.shorts = Array.from({ length: 9 }, (_, i) => {
      const t = DIVE_AT + 0.7 + i * 0.52;
      const a = rng.range(0.15, Math.PI - 0.15);
      return { x: Math.cos(a) * 300, y: at(t) - 60, z: WRECK.middle + Math.sin(a) * 290, from: t - 0.75 };
    });
    // Scrap all around the way in, and well to the sides of the way out.
    this.rocks = Array.from({ length: 64 }, (_, i) => {
      const early = i < 44;
      const y = early ? rng.range(this.edge - 700, this.mouth + 200) : rng.range(this.exit, this.exit - 2600);
      const a = rng.range(0, TAU);
      const out = early ? rng.range(430, 2600) : rng.range(1100, 2600);
      return { x: Math.cos(a) * out, y, z: 150 + Math.sin(a) * out * 0.6, size: rng.range(50, 300), look: Math.floor(rng.range(0, 5)), spin: rng.range(-0.8, 0.8) };
    });
  }

  ship(t: number): Frame['ship'] {
    return between(this.frames, STEP, t, (f) => f.ship);
  }

  lens(t: number): Lens {
    return between(this.frames, STEP, t, (f) => f.lens);
  }

  /** A freighter coming in as she goes out: it slides over her, close. */
  freighter(t: number): V3 & Attitude {
    return { x: 520 - t * 118, y: this.edge - 1250 + (t - EDGE_AT) * 260, z: 420, heading: 1.9, climb: 0, roll: 0.06 };
  }

  private simulate(): void {
    let y = 0;
    let lensX = 0;
    let bank = 0;
    const slope = (t: number): number => (keyed(t + 0.05, SIDE) - keyed(t - 0.05, SIDE)) / 0.1;
    for (let i = 0; i <= LAUNCH_SECONDS / STEP; i++) {
      const t = i * STEP;
      const speed = keyed(t, SPEED);
      y -= speed * STEP;
      const x = keyed(t, SIDE);
      const z = keyed(t, HEIGHT);
      const rise = (keyed(t + 0.05, HEIGHT) - keyed(t - 0.05, HEIGHT)) / 0.1;
      lensX = approach(lensX, x * 0.75, 5, STEP);
      // She leans into a turn before the turn shows.
      bank = approach(bank, clamp((slope(t + 0.3) - slope(t)) * 0.006 + slope(t) * 0.0012, -1.15, 1.15), 7, STEP);
      const back = keyed(t, BACK);
      const over = keyed(t, OVER);
      const shake = keyed(t, SHAKE);
      this.frames.push({
        ship: {
          x, y, z, heading: -Math.PI / 2 + Math.atan2(slope(t), speed), climb: clamp(rise / speed, -0.5, 0.5) * smooth((15 - t) / 2),
          roll: bank + keyed(t, EDGEWISE) + keyed(t, BARREL), thrust: keyed(t, [[0, 1.25], [2, 1], [OUT_AT, 1.1], [15.4, 0.6]]),
        },
        lens: {
          x: lensX, y: y + back, z: z + over, pitch: Math.atan2(back, over) + keyed(t, LOOK_UP), roll: clamp(bank * 0.3, -0.27, 0.27), focal: FOCAL,
          shiftX: Math.sin(t * 51) * shake, shiftY: Math.sin(t * 67 + 1) * shake,
        },
      });
    }
  }
}
