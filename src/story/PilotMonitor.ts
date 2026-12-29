/**
 * Watches how the player flies and fights, and decides how tough the mission
 * should be. The Threat Director does this for the campaign, over whole levels;
 * a story mission is one short flight, so this monitor judges each stretch of
 * it on the spot. It reads the same facts the director collects (hits, near
 * misses, damage, kiting) and adds steering, which only matters in wreckage.
 *
 * The result is `toughness`, 0..1. It picks the next group of enemies
 * (squadrons.ts) and drives the director's pressure, which sets how often
 * aliens attack.
 */
import { clamp, lerp } from '../core/math';
import { scoreComponents } from '../sim/director/performance';
import type { HazardField } from '../sim/hazards/HazardField';
import type { World } from '../sim/World';

/** Each 0..1; null when there was nothing to judge. */
export interface Judgement {
  steering: number | null;
  evasion: number | null;
  survival: number;
  kills: number | null;
  control: number | null;
}

const WEIGHTS: Readonly<Record<keyof Judgement, number>> = { steering: 0.18, evasion: 0.2, survival: 0.27, kills: 0.25, control: 0.1 };
/** Everyone starts gently. */
const START = 0.3;
/** A score of PAR keeps things as they are; the rest moves toughness by GAIN. It eases off faster than it builds up. */
const PAR = 0.7;
const GAIN = 0.7;
const STEP_UP = 0.1;
const STEP_DOWN = 0.2;
/** Being shot down shows where this player's limit is. It stays a little below that, and creeps up again with every clean stretch. */
const LIMIT_DROP = 0.12;
const LIMIT_LEAST = 0.15;
const LIMIT_CREEP = 0.02;
/** Hull per second a steady player brings down. */
const STEADY_DPS = 65;
/** Share of shots on target that counts as good shooting. */
const GOOD_AIM = 0.55;
/** Attack pressure at toughness 0 and 1 (see ThreatDirector.pressure). */
const PRESSURE = [-0.3, 0.6] as const;
/** What being shot down, or being close to it, takes off the pressure, and how fast that wears off. */
const DOWN_RELIEF = 0.35;
const LOW_RELIEF = 0.2;
const RELIEF_FADE = 0.03;
const LOW_HULL = 0.25;

/** What one flight learned about the pilot, for the next try. */
export interface Form {
  toughness: number;
  limit: number;
}

/** Each step of `ease`: what it takes off the pressure (up to `most`), and how tough it may still get. */
const EASE = { step: 0.12, most: 0.5, top: 0.75, less: 0.2 } as const;

export class PilotMonitor {
  private help = 0;
  toughness = START;
  /** The last stretch that was judged. */
  last: Judgement | null = null;
  private relief = 0;
  private limit = 1;
  /** Times shot down in this stretch: whoever goes down doesn't get a harder one next. */
  private downs = 0;
  private enemyHull = 0;
  private startedAt = 0;
  private from = { bumps: 0, tripped: 0, cleared: 0, fired: 0, hit: 0 };

  constructor(private readonly world: World, private readonly field: HazardField) {}

  /** Starts judging a stretch of flying, or a fight against `enemyHull` points of hull. */
  begin(enemies = 0, enemyHull = 0): void {
    const { world, field } = this;
    this.enemyHull = enemyHull;
    this.downs = 0;
    this.startedAt = world.time;
    this.from = { bumps: field.bumps, tripped: field.tripped, cleared: field.cleared, fired: world.stats.shotsFired, hit: world.stats.shotsHit };
    world.director.beginSegment(enemies, enemies, world.player.maxHull);
  }

  /** Ends the stretch and adjusts the toughness for the next one. */
  judge(): Judgement {
    const j = (this.last = this.score());
    let sum = 0;
    let weight = 0;
    for (const key of Object.keys(WEIGHTS) as (keyof Judgement)[]) {
      const value = j[key];
      if (value === null) continue;
      sum += value * WEIGHTS[key];
      weight += WEIGHTS[key];
    }
    if (this.downs === 0) this.limit = Math.min(1, this.limit + LIMIT_CREEP);
    this.toughness = clamp(this.toughness + clamp((sum / weight - PAR) * GAIN, -STEP_DOWN, this.downs > 0 ? 0 : STEP_UP), 0, this.top);
    return j;
  }

  get form(): Form {
    return { toughness: this.toughness, limit: this.limit };
  }

  /** Steps of help after losing again and again; 0 = none. */
  get ease(): number {
    return this.help;
  }

  /** Goes on where an earlier flight ended. */
  resume(form: Form, ease = 0): void {
    this.help = ease;
    this.limit = form.limit;
    this.toughness = Math.min(form.toughness, this.top);
  }

  private get top(): number {
    return Math.min(this.limit, this.help > 0 ? Math.max(0, EASE.top - this.help * EASE.less) : 1);
  }

  /** The player was shot down: back off at once. */
  onDown(drop = LIMIT_DROP): void {
    this.downs++;
    this.relief = DOWN_RELIEF;
    this.limit = Math.max(LIMIT_LEAST, Math.min(this.limit, this.toughness) - drop);
    this.toughness = Math.min(this.toughness, this.limit);
  }

  /** Every simulation step. */
  step(dt: number): void {
    const p = this.world.player;
    this.relief = Math.max(0, this.relief - RELIEF_FADE * dt);
    if (p.status === 'active' && p.hull < p.maxHull * LOW_HULL) this.relief = Math.max(this.relief, LOW_RELIEF);
    this.world.director.pressure = lerp(PRESSURE[0], PRESSURE[1], this.toughness) - this.relief - Math.min(EASE.most, this.ease * EASE.step);
  }

  private score(): Judgement {
    const { world, field, from } = this;
    const seg = world.director.current;
    const parts = scoreComponents(seg, 0);
    const seconds = Math.max(1, world.time - this.startedAt);
    // One knock in a short fight isn't bad steering.
    const flown = Math.max(12, seconds);
    const mines = field.tripped - from.tripped + (field.cleared - from.cleared);
    const fired = world.stats.shotsFired - from.fired;
    const fought = this.enemyHull > 0;
    return {
      steering: field.rocks.length + mines > 0
        ? clamp(1 - ((field.bumps - from.bumps) / flown) * 5 - (mines > 0 ? ((field.tripped - from.tripped) / mines) * 0.6 : 0), 0, 1)
        : null,
      evasion: seg.hitsTaken + seg.nearMisses >= 3 ? parts.evasion : null,
      survival: parts.survival,
      // Three seconds to close in, then steady fire.
      kills: fought ? clamp((3 + this.enemyHull / STEADY_DPS) / seconds, 0, 1) : null,
      control: fought ? (fired >= 10 ? (parts.composure + clamp((world.stats.shotsHit - from.hit) / fired / GOOD_AIM, 0, 1)) / 2 : parts.composure) : null,
    };
  }
}
