/**
 * Performs specials: turns the steps in config/specials.ts into blasts,
 * projectiles and zones, and runs those zones.
 *
 * Damage is a share of the target's full hull (see `hurt`). A cast is one
 * button press; its id lets a boss take only so much from each.
 *
 * See docs/modules/SPECIALS.md.
 */
import { COMMS_RANGE } from '../config/arena';
import { BIG_SHARE, BOSS_CAP, BOSS_SHARE, type SpecialDef, type SpecialStep, type Touch } from '../config/specials';
import { COMMAND_MAX } from '../config/squad';
import { dist, distToSegment } from '../core/math';
import { damageAlien } from './combat';
import type { Alien, EntityId, Projectile, Ship, Zone } from './types';
import type { StepContext, System, World } from './World';

const DASH_SPEED = 2100;
/** Zones that deal damage over time do it in ticks. */
const TICK = 0.1;
const MINE_ARM = 0.35;

interface Cast {
  id: number;
  ship: Ship;
  def: SpecialDef;
  t: number;
  /** Steps not performed yet. */
  todo: { at: number; run: () => void }[];
}

/** Who is behind a hit: the cast, and the ship that gets the credit. */
interface Source {
  cast: number;
  ship: EntityId;
}

const alive = (a: Alien): boolean => a.alive && a.phase === 'active';
const isBig = (a: Alien): boolean => a.def.big || a.def.mass >= 2;

/** Takes `power` of the alien's full hull, less for big ones and bosses. */
function hurt(world: World, { cast, ship }: Source, a: Alien, power: number, touch: Touch, fromX: number, fromY: number, leech = 0): void {
  if (!alive(a)) return;
  const boss = !!a.def.boss || !!a.def.bossOnly;
  let share = power * (boss ? BOSS_SHARE : isBig(a) ? BIG_SHARE : 1);
  if (boss) {
    if (a.tollCast !== cast) [a.tollCast, a.toll] = [cast, 0];
    share = Math.min(share, BOSS_CAP - a.toll);
    a.toll += share;
  }
  if (touch.stun && a.def.behaviour !== 'segment') a.frozen = Math.max(a.frozen, touch.stun * (boss ? 0.25 : 1));
  damageAlien(world, a, {
    damage: Math.max(0, share) * a.maxHull, knockback: touch.push ?? 40, spin: 3, stagger: 0.3, fromX, fromY, ignoresShield: true,
    burn: touch.burn ? { dps: 10, seconds: touch.burn } : null, emp: touch.emp ?? 0, sourceId: ship,
  });
  if (a.alive || leech <= 0) return;
  const s = world.ships.find((o) => o.id === ship);
  if (s?.status === 'active') s.hull = Math.min(s.maxHull, s.hull + s.maxHull * leech);
}

function blast(world: World, from: Source, x: number, y: number, radius: number, power: number, touch: Touch, color: number, leech = 0): void {
  world.bus.emit('explosion', { x, y, radius, color, friendly: true });
  // A copy: kills can add spawnlings, and those shouldn't be caught by the blast that made them.
  for (const a of [...world.aliens]) if (dist(x, y, a.x, a.y) <= radius + a.def.radius) hurt(world, from, a, power, touch, x, y, leech);
}

/** A special's projectile reached an alien (called by the collision system). */
export function specialHit(world: World, p: Projectile, a: Alien): void {
  const from = { cast: p.cast, ship: p.ownerId ?? world.player.id };
  if (p.splash > 0) blast(world, from, p.x, p.y, p.splash, p.power, {}, p.tint ?? 0xffffff);
  else hurt(world, from, a, p.power, { push: p.knockback }, p.x - p.vx, p.y - p.vy);
}

/** Middle of the thickest group of aliens within `reach`, or a point ahead of the ship. */
function crowd(world: World, s: Ship, reach: number): { x: number; y: number } {
  const near = world.aliens.filter((a) => alive(a) && dist(s.x, s.y, a.x, a.y) < reach);
  let best: Alien | null = null;
  let most = -1;
  for (const a of near) {
    const n = near.filter((o) => dist(a.x, a.y, o.x, o.y) < 350).length;
    if (n > most) [most, best] = [n, a];
  }
  if (best) return { x: best.x, y: best.y };
  return { x: s.x + Math.cos(s.aim) * 400, y: s.y + Math.sin(s.aim) * 400 };
}

function addZone(world: World, z: Omit<Zone, 'id' | 'age' | 'tick' | 'hitIds'>): void {
  world.zones.push({ ...z, id: world.newId(), age: 0, tick: 0, hitIds: [] });
}

/** Aliens already picked by this cast's strikes, so each hit finds a new one. */
type Picked = Set<number>;

function perform(world: World, cast: Cast, step: SpecialStep, picked: Picked): void {
  const { ship: s, def } = cast;
  const color = s.def.color;
  const from = { cast: cast.id, ship: s.id };
  const base = { cast: cast.id, by: s.id, color, follow: null, x: s.x, y: s.y, angle: 0, turn: 0, width: 0, blades: 0, pull: 0, touch: {}, leech: def.leech ?? 0 };
  const ring = (count: number, r: number, put: (x: number, y: number) => void) => {
    const a0 = world.rng.range(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / count) * Math.PI * 2;
      put(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
    }
  };
  switch (step.do) {
    case 'blast': {
      const at = step.where === 'crowd' ? crowd(world, s, step.reach ?? 1000) : s;
      blast(world, from, at.x, at.y, step.radius, step.power, step, color, def.leech);
      world.bus.emit('hitStop', { ms: 80 });
      return;
    }
    case 'wave':
      addZone(world, { ...base, kind: 'wave', radius: step.radius, life: step.radius / step.speed, power: step.power, touch: step });
      return;
    case 'strikes': {
      const targets = world.aliens.filter((a) => alive(a) && dist(s.x, s.y, a.x, a.y) < step.reach && !(step.smallOnly && (isBig(a) || a.def.boss || a.def.bossOnly)));
      const fresh = targets.filter((a) => !picked.has(a.id));
      const pool = fresh.length > 0 ? fresh : targets;
      if (pool.length === 0) return;
      const t = pool[Math.floor(world.rng.next() * pool.length)]!;
      picked.add(t.id);
      world.bus.emit('strike', { look: step.look, x: t.x, y: t.y, radius: step.radius, color });
      blast(world, from, t.x, t.y, step.radius, step.power, step, color, def.leech);
      if (step.fire) addZone(world, { ...base, kind: 'fire', x: t.x, y: t.y, radius: step.radius, life: step.fire, power: 0.4 });
      return;
    }
    case 'missiles': {
      const near = world.aliens.filter(alive).sort((a, b) => dist(s.x, s.y, a.x, a.y) - dist(s.x, s.y, b.x, b.y)).slice(0, step.count);
      for (let i = 0; i < step.count; i++) {
        const a = s.aim + (i / step.count) * Math.PI * 2;
        world.spawnProjectile({
          team: 'hero', ownerId: s.id, kind: 'seeker', x: s.x, y: s.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820,
          life: 2.6, radius: step.radius > 200 ? 26 : 13, damage: 0, pierceLeft: 0, homing: 7, targetId: near.length ? near[i % near.length]!.id : null,
          splash: step.radius, chain: 0, chainRange: 0, knockback: 200, spin: 3, stagger: 0.3, power: step.power, cast: cast.id, tint: color,
        });
      }
      return;
    }
    case 'nova':
      for (let i = 0; i < step.count; i++) {
        const a = s.aim + (i / step.count) * Math.PI * 2;
        world.spawnProjectile({
          team: 'hero', ownerId: s.id, kind: 'needle', x: s.x, y: s.y, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500,
          life: step.range / 1500, radius: 17, damage: 0, pierceLeft: step.pierce, homing: 0, targetId: null,
          splash: 0, chain: 0, chainRange: 0, knockback: 160, spin: 4, stagger: 0.3, power: step.power, cast: cast.id, tint: color,
        });
      }
      return;
    case 'beam':
      for (let i = 0; i < step.count; i++) {
        addZone(world, {
          ...base, kind: 'beam', follow: s.id, angle: s.aim - step.sweep / 2 + (i - (step.count - 1) / 2) * step.spread,
          turn: step.sweep / step.seconds, radius: step.length, width: step.width, life: step.seconds, power: step.power, touch: step,
        });
      }
      return;
    case 'well':
      addZone(world, { ...base, ...crowd(world, s, step.reach), kind: 'well', radius: step.radius, life: step.seconds, power: step.power, pull: step.pull });
      return;
    case 'fire':
      ring(step.count, step.ring, (x, y) => addZone(world, { ...base, kind: 'fire', x, y, radius: step.radius, life: step.seconds, power: step.power }));
      return;
    case 'mines':
      ring(step.count, step.ring, (x, y) => addZone(world, { ...base, kind: 'mine', x, y, radius: step.radius, life: step.seconds, power: step.power }));
      return;
    case 'orbit':
      addZone(world, { ...base, kind: 'orbit', follow: s.id, radius: step.radius, life: step.seconds, power: step.power, blades: step.blades, turn: 5, touch: step });
      return;
    case 'dash': {
      const moving = Math.hypot(s.thrustX, s.thrustY) > 0.1;
      const a = moving ? Math.atan2(s.thrustY, s.thrustX) : s.angle;
      const seconds = step.distance / DASH_SPEED;
      s.dash = { vx: Math.cos(a) * DASH_SPEED, vy: Math.sin(a) * DASH_SPEED, left: seconds };
      s.guard = Math.max(s.guard, seconds + 0.35);
      addZone(world, { ...base, kind: 'ram', follow: s.id, radius: step.width, life: seconds + 0.1, power: step.power, touch: step });
      return;
    }
    case 'madness':
      world.aliens
        .filter((a) => alive(a) && !a.def.boss && !a.def.bossOnly && dist(s.x, s.y, a.x, a.y) < step.radius)
        .slice(0, step.count)
        .forEach((a) => {
          a.berserk = step.seconds;
          a.hunter = false;
          a.fleeing = 0;
          world.bus.emit('alienBerserk', { id: a.id, x: a.x, y: a.y });
        });
      return;
    case 'self':
      if (step.shield) s.guard = Math.max(s.guard, step.shield);
      // A special never costs the last of the hull.
      if (step.hull) s.hull = Math.max(Math.min(s.hull, 1), s.hull + s.maxHull * step.hull);
      if (step.jam) s.jam = Math.max(s.jam, step.jam);
      if (step.speed) s.surge = { mul: step.speed.mul, left: step.speed.seconds };
      if (step.heavy) s.heavyCooldown = Math.max(s.heavyCooldown, step.heavy);
      if (step.meter) world.squad.meter = Math.max(0, Math.min(COMMAND_MAX, world.squad.meter + step.meter));
      return;
  }
}

export class SpecialSystem implements System {
  private casts: Cast[] = [];
  private nextCast = 1;

  /** Starts a special from a ship's loadout. The World has already checked it is ready. */
  start(world: World, ship: Ship, def: SpecialDef): void {
    const cast: Cast = { id: this.nextCast++, ship, def, t: 0, todo: [] };
    const picked: Picked = new Set();
    for (const step of def.steps) {
      const at = step.at ?? 0;
      const times = step.do === 'strikes' ? step.count : 1;
      const every = step.do === 'strikes' ? step.every : 0;
      for (let i = 0; i < times; i++) cast.todo.push({ at: at + i * every, run: () => perform(world, cast, step, picked) });
    }
    this.casts.push(cast);
  }

  update(world: World, { dt }: StepContext): void {
    for (const s of world.ships) this.tickShip(s, dt);

    for (const c of this.casts) {
      if (c.ship.status !== 'active') {
        c.todo = [];
        continue;
      }
      c.t += dt;
      const due = c.todo.filter((x) => x.at <= c.t);
      c.todo = c.todo.filter((x) => x.at > c.t);
      due.forEach((x) => x.run());
    }
    this.casts = this.casts.filter((c) => c.todo.length > 0);

    for (const z of [...world.zones]) this.tickZone(world, z, dt);
  }

  private tickShip(s: Ship, dt: number): void {
    for (const sp of s.specials) if (sp.left > 0) sp.left = Math.max(0, sp.left - dt);
    if (s.guard > 0) s.guard -= dt;
    if (s.jam > 0) s.jam -= dt;
    if (s.surge && (s.surge.left -= dt) <= 0) s.surge = null;
    if (!s.dash) return;
    s.dash.left -= dt;
    // Never carries the ship out of comms range by itself.
    const out = Math.hypot(s.x, s.y) > COMMS_RANGE - 120 && s.x * s.dash.vx + s.y * s.dash.vy > 0;
    if (s.dash.left > 0 && !out && s.status === 'active') return;
    const k = s.def.speed / Math.hypot(s.dash.vx, s.dash.vy);
    s.vx = s.dash.vx * k;
    s.vy = s.dash.vy * k;
    s.dash = null;
  }

  private tickZone(world: World, z: Zone, dt: number): void {
    z.age += dt;
    z.angle += z.turn * dt;
    if (z.follow !== null) {
      const s = world.ships.find((x) => x.id === z.follow);
      if (!s || s.status !== 'active') {
        z.age = z.life;
        return;
      }
      z.x = s.x;
      z.y = s.y;
    }
    const from = { cast: z.cast, ship: z.by };
    const hit = (a: Alien, power: number) => hurt(world, from, a, power, z.touch, z.x, z.y, z.leech);
    const within = (r: number) => world.aliens.filter((a) => alive(a) && dist(z.x, z.y, a.x, a.y) <= r + a.def.radius);

    if (z.kind === 'wave' || z.kind === 'ram') {
      const r = z.kind === 'wave' ? z.radius * Math.min(1, z.age / z.life) : z.radius;
      for (const a of within(r)) {
        if (z.hitIds.includes(a.id)) continue;
        z.hitIds.push(a.id);
        hit(a, z.power);
      }
      return;
    }
    if (z.kind === 'mine') {
      if (z.age < MINE_ARM || within(z.radius * 0.45).length === 0) return;
      z.age = z.life;
      blast(world, from, z.x, z.y, z.radius, z.power, { push: 250 }, z.color);
      return;
    }
    if (z.kind === 'well') {
      for (const a of within(z.radius)) {
        if (a.def.boss || a.def.bossOnly) continue;
        const d = Math.max(1, dist(z.x, z.y, a.x, a.y));
        const step = Math.min(d, (z.pull / Math.sqrt(a.def.mass)) * dt);
        a.x += ((z.x - a.x) / d) * step;
        a.y += ((z.y - a.y) / d) * step;
      }
    }
    z.tick -= dt;
    if (z.tick > 0) return;
    z.tick += TICK;
    const reached = z.kind === 'beam'
      ? world.aliens.filter((a) => alive(a) && distToSegment(a.x, a.y, z.x, z.y, z.x + Math.cos(z.angle) * z.radius, z.y + Math.sin(z.angle) * z.radius) <= z.width / 2 + a.def.radius)
      : within(z.radius);
    for (const a of reached) hit(a, z.power * TICK);
  }
}
