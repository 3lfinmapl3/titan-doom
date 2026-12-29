/**
 * Everything that drifts: rocks, comets and devices. Holds the state and the
 * ways to add to it; HazardSystem moves it and works out what hits what.
 *
 * The field travels with the player. Pieces left behind come round again ahead
 * of the ship, so space never runs empty, whichever way the player flies. Who
 * fills it is up to the owner: HazardDirector in the campaign, the script in a
 * story mission.
 */
import { COMET, FUEL, MINE, ROCK, TERRITORIES, WELL, WIRE, type DeviceKind, type TerritoryId } from '../../config/hazards';
import type { Rng } from '../../core/rng';
import type { EntityId, Team } from '../types';
import type { World } from '../World';

export interface Rock {
  id: EntityId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  spin: number;
  look: string;
  /** Which picture of that look. */
  piece: number;
  hull: number;
  maxHull: number;
  comet: boolean;
  /** Seconds it still counts as thrown, and who threw it. */
  thrown: number;
  thrownBy: EntityId | null;
  /** Thrown by a Slinger: damage it does to the first ship it hits. */
  punch: number;
  age: number;
  flash: number;
}

export interface Device {
  id: EntityId;
  kind: DeviceKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  age: number;
  hull: number;
  /** Mines and pods: seconds until it goes off, or null. */
  fuse: number | null;
  /** Mines: follows the player, so it can't be missed. */
  seeks: boolean;
  /** Wires: the other pylon. */
  partner: Device | null;
  /** Turrets: whose it is, and for how long. */
  side: Team | null;
  left: number;
  /** Seconds until it works again. */
  rest: number;
  /** Who set it off. */
  by: EntityId | null;
}

export const AHEAD = 1450;
export const BEHIND = 1750;
/** How deep the belt ahead is. Little, so the pieces there are can be seen. */
const SLACK = 450;
/** Seconds of calm before the first comet. */
const FIRST_COMET = 5;
export const PIECES = 5;

const rockHull = (radius: number): number => 12 + (radius / ROCK.maxRadius) ** 2 * (ROCK.hull - 12);

export class HazardField {
  readonly rocks: Rock[] = [];
  readonly devices: Device[] = [];
  territory: TerritoryId = 'titan';
  /** Damage to the player's side: 0 = only shoves, 1 = full. */
  harm = 1;
  /** Seconds between new ones ahead of the ship, or null for none. */
  mineEvery: number | null = null;
  cometEvery: number | null = null;

  /** Mines the player set off, mines they got past, and hard knocks. */
  tripped = 0;
  cleared = 0;
  bumps = 0;
  /** Kills made by the surroundings. */
  kills = 0;

  /** Who gets the credit for the blast going off right now, and whether the surroundings are doing damage. */
  credit: EntityId | null = null;
  striking = false;
  private count = 0;
  private mineTimer = 0;
  private cometTimer: number = FIRST_COMET;

  constructor(private readonly world: World, readonly rng: Rng) {}

  get active(): boolean {
    return this.count > 0 || this.rocks.length + this.devices.length > 0 || this.mineEvery !== null || this.cometEvery !== null;
  }

  /** Nothing is left, at once. */
  clear(): void {
    this.rocks.length = this.devices.length = 0;
    this.count = 0;
    this.mineEvery = this.cometEvery = null;
  }

  /** How many pieces drift around the ship. New ones appear ahead; spare ones are left behind. */
  setCount(count: number): void {
    this.count = count;
  }

  /** Pieces all around the ship, none closer than `from`: how a level opens. */
  scatter(count: number, from: number, to: number): void {
    const p = this.world.player;
    for (let i = 0; i < count; i++) {
      const a = ((i + this.rng.range(0, 0.8)) / count) * Math.PI * 2;
      const d = this.rng.range(from, to);
      this.addRock({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
    }
  }

  /** A point ahead of the ship, up to `spread` radians to either side. */
  ahead(distance: number, spread: number): { x: number; y: number } {
    const p = this.world.player;
    const speed = Math.hypot(p.vx, p.vy);
    const heading = (speed > 40 ? Math.atan2(p.vy, p.vx) : p.angle) + this.rng.range(-spread, spread);
    return { x: p.x + Math.cos(heading) * distance, y: p.y + Math.sin(heading) * distance };
  }

  addRock(over: Partial<Rock> = {}): Rock {
    const { rng } = this;
    const looks = TERRITORIES[this.territory].looks;
    const radius = over.radius ?? rng.range(ROCK.minRadius, ROCK.maxRadius);
    const hull = rockHull(radius);
    const rock: Rock = {
      id: this.world.newId(), x: 0, y: 0, vx: rng.range(-22, 22), vy: rng.range(-22, 22), radius, angle: rng.range(0, 6.28), spin: rng.range(-0.4, 0.4),
      look: looks[rng.int(0, looks.length - 1)]!, piece: rng.int(0, PIECES - 1), hull, maxHull: hull, comet: false, thrown: 0, thrownBy: null, punch: 0, age: 0, flash: 0, ...over,
    };
    this.rocks.push(rock);
    return rock;
  }

  /** A comet from off screen, aimed at where the player is about to be. */
  addComet(): void {
    const p = this.world.player;
    const from = this.rng.range(0, Math.PI * 2);
    const t = COMET.distance / COMET.speed;
    const at = { x: p.x + p.vx * t * 0.8, y: p.y + p.vy * t * 0.8 };
    const x = at.x + Math.cos(from) * COMET.distance;
    const y = at.y + Math.sin(from) * COMET.distance;
    this.addRock({
      x, y, vx: -Math.cos(from) * COMET.speed, vy: -Math.sin(from) * COMET.speed, radius: COMET.radius, look: 'ice', comet: true, spin: 1.4, hull: COMET.hull, maxHull: COMET.hull,
    });
  }

  add(kind: DeviceKind, at = this.ahead(AHEAD, 0.6), over: Partial<Device> = {}): Device {
    const { rng } = this;
    const hull = { mine: MINE.hull, fuel: FUEL.hull, wire: WIRE.hull, well: Infinity, turret: Infinity }[kind];
    const make = (x: number, y: number): Device => ({
      id: this.world.newId(), kind, x, y, vx: 0, vy: 0, angle: rng.range(0, 6.28), age: 0, hull, fuse: null, seeks: false,
      partner: null, side: null, left: kind === 'well' ? WELL.life : 0, rest: 0, by: null, ...over,
    });
    const d = make(at.x, at.y);
    this.devices.push(d);
    if (kind === 'fuel') Object.assign(d, { vx: rng.range(-18, 18), vy: rng.range(-18, 18) });
    if (kind === 'wire') {
      const a = rng.range(0, Math.PI);
      const other = make(at.x + Math.cos(a) * WIRE.span, at.y + Math.sin(a) * WIRE.span);
      other.partner = d;
      d.partner = other;
      this.devices.push(other);
    }
    return d;
  }

  addMine(seeks: boolean, distance = AHEAD, spread = 0.3): void {
    this.add('mine', this.ahead(distance, spread), { seeks });
  }

  /** Keeps the numbers up and lets go of what is far behind. */
  update(dt: number): void {
    const { rng } = this;
    const p = this.world.player;
    if (this.mineEvery !== null && (this.mineTimer -= dt) <= 0) {
      this.mineTimer = this.mineEvery;
      this.addMine(false, AHEAD, 0.45);
    }
    if (this.cometEvery === null) this.cometTimer = FIRST_COMET;
    else if ((this.cometTimer -= dt) <= 0) {
      this.cometTimer = this.cometEvery * rng.range(0.75, 1.25);
      this.addComet();
    }

    let drifting = 0;
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i]!;
      const far = Math.hypot(r.x - p.x, r.y - p.y);
      if (r.comet ? r.age > COMET.life && far > BEHIND : far > (drifting >= this.count ? BEHIND : BEHIND + SLACK)) this.rocks.splice(i, 1);
      else if (!r.comet) drifting++;
    }
    for (; drifting < this.count; drifting++) this.addRock(this.ahead(AHEAD + rng.range(0, SLACK), 0.8));

    for (let i = this.devices.length - 1; i >= 0; i--) {
      const d = this.devices[i];
      // The other end of a wire may just have gone with its partner.
      if (!d || d.seeks || Math.hypot(d.x - p.x, d.y - p.y) < BEHIND + 900) continue;
      if (d.kind === 'mine' && d.fuse === null) this.cleared++;
      this.remove(d);
    }
  }

  remove(d: Device): void {
    for (const gone of d.partner ? [d, d.partner] : [d]) {
      const i = this.devices.indexOf(gone);
      if (i >= 0) this.devices.splice(i, 1);
    }
  }
}
