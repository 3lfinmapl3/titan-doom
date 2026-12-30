/**
 * A story mission with a real battle in it: wave after wave of Wreckers, each
 * made for how the player did in the last one, with old tricks drifting in and
 * the arrow leading on between them. It can be lost; the next try begins with
 * the battle, and after losing again and again it gets easier.
 */
import type { AlienDef } from '../config/aliens';
import type { World } from '../sim/World';
import type { Bill } from './Bill';
import type { Journey } from './Homeward';
import type { Form } from './PilotMonitor';
import { wait, type Script } from './script';
import { breather, mob } from './squadrons';
import { HULL_FLOOR, StoryMission } from './StoryMission';

/** A group is this big at most, and the next one follows when so many are left, or after so long. */
const GROUP = { most: 5, left: 4, seconds: 6 } as const;
/** A defeat says more about the player's limit than being shot down once. */
const DEFEAT_DROP = 0.22;
/** Help after losing again and again: what each step leaves of a machine's hull and damage. */
const EASED = { hull: 0.86, damage: 0.8 } as const;
/** Slow motion when it is over, and how long it stays quiet. */
const AFTERMATH = { slow: 0.25, seconds: 2.6, quiet: 1.2 } as const;
/** How fast the machines leave when they are called off, units/s. */
const LEAVE = 420;
/** What the player has been shown drifts in with each wave, and the sides it comes from. */
const TRICKS = ['turret', 'wire', 'fuel', 'turret', 'fuel'] as const;
const SIDES: readonly (readonly number[])[] = [[0], [-Math.PI / 2, Math.PI / 2], [Math.PI], [-Math.PI / 2, Math.PI, Math.PI / 2]];

/** Another try after a defeat. */
export interface Again {
  /** Mission 2: Barrow has forgotten nothing. */
  bill?: Bill;
  form: Form;
  /** Steps of help (story/defeats.ts). */
  ease: number;
  /** The part it begins with (StoryMission.part). */
  part?: number;
}

export interface Entrance {
  /** This many have come already. */
  there?: number;
  /** Follows shortly after they come. */
  remark?: () => void;
}

export abstract class WaveMission extends StoryMission {
  /** The hull decides now. */
  protected fighting = false;
  protected calledOff = false;

  constructor(world: World, name: string | null, protected readonly again: Again | null, journey: Journey) {
    super(world, name, journey);
    if (again) this.monitor.resume(again.form, again.ease);
  }

  /** What is said and done when the battle is lost. Ends with `failed`. */
  protected abstract lost(): Script;

  override step(dt: number): void {
    super.step(dt);
    if (this.calledOff) this.leave(dt);
    const p = this.world.player;
    if (this.fighting && p.hull <= p.maxHull * HULL_FLOOR + 0.01) this.lose();
  }

  /** `size` machines for wave `n`. `harder`: how much tougher than the player has shown to handle. */
  protected machines(n: number, size: number, harder = 0): AlienDef[] {
    const { toughness, ease } = this.monitor;
    return mob(n, Math.max(4, size - ease * 2), Math.min(1, toughness + (ease === 0 ? harder : 0)), this.world.rng).map((d) => this.eased(d));
  }

  protected eased(def: AlienDef): AlienDef {
    const { ease } = this.monitor;
    return ease === 0 ? def : { ...def, hull: Math.round(def.hull * EASED.hull ** ease), damage: def.damage * EASED.damage ** ease };
  }

  /** One wave, with what the player knows drifting in, and a rest after it. */
  protected *assault(n: number, enemies: AlienDef[], entrance: Entrance = {}): Script {
    const { field, monitor } = this;
    for (const i of [n, n + 1]) field.add(TRICKS[i % TRICKS.length]!, field.ahead(800, 0.6));
    if (this.trail) this.arrive();
    yield* this.wave(enemies, SIDES[n % SIDES.length]!, entrance);
    this.lead();
    yield wait(breather(monitor.toughness));
  }

  /** Sends them in from these sides, and is over when nobody is left. */
  private *wave(enemies: AlienDef[], sides: readonly number[], { there = 0, remark }: Entrance): Script {
    const { world, monitor } = this;
    monitor.begin(enemies.length, enemies.reduce((sum, d) => sum + d.hull, 0));
    const left = (): number => world.aliens.filter((a) => a.alive && a.def.damage > 0).length;
    const from = this.clock;
    const speak = (): void => {
      if (!remark || this.clock - from < 5) return;
      remark();
      remark = undefined;
    };
    const coming = enemies.slice(there);
    for (let i = 0; coming.length > 0; i++) {
      this.spawn(coming.splice(0, GROUP.most), sides[i % sides.length]!);
      const since = this.clock;
      yield (): boolean => {
        speak();
        return coming.length === 0 || left() <= GROUP.left || this.clock - since > GROUP.seconds;
      };
    }
    yield (): boolean => {
      speak();
      return left() === 0;
    };
    monitor.judge();
  }

  protected *won(): Script {
    if (this.trail) this.arrive();
    this.fighting = false;
    this.controls.fire = false;
    this.field.harm = 0;
    this.score = null;
    this.slowTo = AFTERMATH.slow;
    this.onMoment('won');
    yield wait(AFTERMATH.seconds);
    this.slowTo = null;
    this.shot = 'flight';
    yield wait(AFTERMATH.quiet);
  }

  private lose(): void {
    this.fighting = false;
    this.monitor.onDown(DEFEAT_DROP);
    this.divert(this.defeat());
  }

  /** Whoever sent them, they let go. */
  private *defeat(): Script {
    this.trail = null;
    this.mark = null;
    this.controls.stick = this.controls.fire = false;
    this.radio = null;
    this.pulling = this.repairing = false;
    this.calledOff = true;
    this.abrupt = true;
    this.score = null;
    this.slowTo = AFTERMATH.slow;
    this.onMoment('lost');
    yield wait(AFTERMATH.seconds);
    this.slowTo = null;
    yield* this.lost();
    this.failed = true;
  }

  /** The arrow points to the base, this far off, and the player flies there. */
  protected sendHome(distance: number): void {
    this.home.approach(distance);
    this.gps = true;
    this.controls.stick = true;
  }

  /** They turn away, and nothing of theirs can hurt any more. */
  private leave(dt: number): void {
    const { player: p, aliens, projectiles } = this.world;
    this.world.calm = 1;
    for (const s of projectiles) if (s.team === 'alien') s.life = 0;
    for (const a of aliens) {
      const d = Math.max(1, Math.hypot(a.x - p.x, a.y - p.y));
      const [dx, dy] = [(a.x - p.x) / d, (a.y - p.y) / d];
      a.attackTimer = 9;
      a.grip = null;
      a.x += dx * LEAVE * dt;
      a.y += dy * LEAVE * dt;
      a.angle = Math.atan2(dy, dx);
    }
  }
}
