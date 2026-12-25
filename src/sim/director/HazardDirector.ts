/**
 * Decides what the surroundings do in a campaign or Endless battle. It takes
 * turns with the Threat Director: while many aliens are out it thins the rocks,
 * holds back comets and leaves fuel pods to use; in the lulls it fills space up
 * again. It also makes sure that hanging still is never a plan: a pilot who
 * stops for a few seconds gets a comet.
 */
import { DEVICE_FROM_LEVEL, LEVEL_TERRITORY, MAX_DEVICES, TERRITORIES, type DeviceKind } from '../../config/hazards';
import type { StepContext, System, World } from '../World';

/** Alien cost on screen that counts as a full fight. */
const FULL_FIGHT = 14;
const QUIET = 0.45;
/** What a level opens with, within view but clear of the ship. */
const OPENING = { count: 9, from: 420, to: 1300 } as const;
/** Seconds before the first hazards of a level, and between devices. */
const GRACE = 5;
const DEVICE_EVERY = 8;
/** Slower than this share of top speed for this long is parking. */
const PARKED = { speed: 0.22, after: 3.5, again: 4.5 } as const;

export class HazardDirector implements System {
  /** Seconds the player has been nearly still. */
  private still = 0;
  private timer = GRACE;
  private level = -1;

  update(world: World, { dt }: StepContext): void {
    const { hazards: field, level } = world;
    if (level.number !== this.level) this.newLevel(world);
    if (level.phase !== 'combat') {
      // Nothing new during breaks and results.
      field.cometEvery = null;
      this.still = 0;
      return;
    }
    const land = TERRITORIES[field.territory];
    const fight = this.fight(world);
    const busy = fight > QUIET;
    field.setCount(Math.round(land.calm + (land.busy - land.calm) * Math.min(1, fight)));
    field.cometEvery = busy ? null : land.comets;

    this.keepMoving(world, dt);
    if ((this.timer -= dt) > 0) return;
    this.timer = DEVICE_EVERY * field.rng.range(0.8, 1.3);
    // A wire is two devices but one trap.
    const traps = field.devices.filter((d) => !d.partner || d.id < d.partner.id).length;
    if (traps >= MAX_DEVICES) return;
    const kind = this.pick(world, busy);
    if (kind) field.add(kind);
  }

  private newLevel(world: World): void {
    this.level = world.level.number;
    this.timer = GRACE;
    this.still = 0;
    world.hazards.clear();
    world.hazards.territory = LEVEL_TERRITORY[(this.level - 1) % LEVEL_TERRITORY.length]!;
    world.hazards.scatter(OPENING.count, OPENING.from, OPENING.to);
  }

  /** 0 = empty sky, 1 = as much as the player can handle. */
  private fight(world: World): number {
    let cost = 0;
    for (const a of world.aliens) if (a.alive && a.def.behaviour !== 'segment') cost += a.def.cost;
    return Math.min(1, cost / FULL_FIGHT);
  }

  private keepMoving(world: World, dt: number): void {
    const p = world.player;
    const still = p.status === 'active' && Math.hypot(p.vx, p.vy) < p.def.speed * PARKED.speed;
    this.still = still ? this.still + dt : Math.min(this.still, 0);
    if (this.still < PARKED.after) return;
    this.still = PARKED.after - PARKED.again;
    world.hazards.addComet();
  }

  private pick(world: World, busy: boolean): DeviceKind | null {
    const { hazards: field, level } = world;
    const weights = Object.entries(TERRITORIES[field.territory].devices) as [DeviceKind, number][];
    const open = weights
      .filter(([kind]) => level.number >= DEVICE_FROM_LEVEL[kind])
      // In a fight: things to use, not things to fear.
      .map(([kind, w]) => [kind, busy && kind === 'mine' ? 0 : busy && kind === 'fuel' ? w * 2 : w] as const);
    if (open.length === 0) return level.number >= DEVICE_FROM_LEVEL.fuel ? 'fuel' : null;
    let roll = field.rng.next() * open.reduce((s, [, w]) => s + w, 0);
    for (const [kind, w] of open) if ((roll -= w) < 0) return kind;
    return null;
  }
}
