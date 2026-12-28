/**
 * The death of a big alien takes a moment: it burns, tumbles and bursts along
 * its hull (a Hulk), goes up, and throws pieces (Wrecks) that tear into any
 * alien in their way. Wreckage never harms a hero ship. Kills by it belong to
 * whoever shot the thing down.
 */
import { WRECK } from '../../config/wreck';
import { clamp } from '../../core/math';
import { damageAlien, explode } from '../combat';
import type { Alien, EntityId } from '../types';
import type { StepContext, System, World } from '../World';

export interface Hulk {
  id: EntityId;
  /** The alien as it was when it died; the renderer reads its picture from it. */
  body: Alien;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  age: number;
  life: number;
  nextPop: number;
  sourceId: EntityId | null;
}

export interface Wreck {
  id: EntityId;
  body: Alien;
  /** Which part of the picture it is. */
  piece: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  radius: number;
  age: number;
  life: number;
  damage: number;
  hit: Set<EntityId>;
  sourceId: EntityId | null;
}

const kind = (a: Alien): 'boss' | 'big' | 'other' => (a.def.boss ? 'boss' : a.def.big ? 'big' : 'other');

/** A big alien starts to die. */
export function breakUp(world: World, a: Alien, sourceId: EntityId | null): void {
  const k = kind(a);
  world.hulks.push({
    id: world.newId(), body: a, x: a.x, y: a.y, vx: a.vx * 0.7, vy: a.vy * 0.7, angle: a.angle,
    spin: a.spin * 0.5 + world.rng.range(-1.1, 1.1), age: 0, life: k === 'other' ? world.rng.range(...WRECK.burn.other) : WRECK.burn[k], nextPop: 0, sourceId,
  });
}

/** Throws the pieces of `a` out from where it is. */
export function scatter(world: World, a: Alien, at: { x: number; y: number; vx: number; vy: number; angle: number }, sourceId: EntityId | null): void {
  const n = Math.min(WRECK.pieces[kind(a)], WRECK.max - world.wrecks.length);
  const from = world.rng.range(0, Math.PI * 2);
  for (let i = 0; i < n; i++) {
    const ang = from + ((i + world.rng.range(-0.3, 0.3)) / n) * Math.PI * 2;
    const speed = world.rng.range(...WRECK.speed);
    world.wrecks.push({
      id: world.newId(), body: a, piece: i, angle: at.angle, spin: world.rng.range(-5, 5),
      x: at.x + Math.cos(ang) * a.def.radius * 0.4, y: at.y + Math.sin(ang) * a.def.radius * 0.4,
      vx: at.vx * 0.6 + Math.cos(ang) * speed, vy: at.vy * 0.6 + Math.sin(ang) * speed,
      radius: clamp(a.def.radius * 0.3, 10, 40), age: 0, life: world.rng.range(...WRECK.life),
      damage: a.def.splitsInto ? 0 : Math.min(WRECK.maxDamage, WRECK.damage + a.maxHull * WRECK.hullShare), hit: new Set([a.id]), sourceId,
    });
  }
}

export class WreckageSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const h of [...world.hulks]) this.hulk(world, h, dt);
    for (const w of [...world.wrecks]) this.wreck(world, w, dt);
    keep(world.hulks, (h) => h.age < h.life);
    keep(world.wrecks, (w) => w.age < w.life);
  }

  private hulk(world: World, h: Hulk, dt: number): void {
    h.age += dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.angle += h.spin * dt;
    h.nextPop -= dt;
    const { radius, deathBlast, color } = h.body.def;
    if (h.age >= h.life) {
      const reach = deathBlast ?? radius * 2;
      // A boss's brood is already out there and must survive its mother.
      if (h.body.def.splitsInto) world.bus.emit('explosion', { x: h.x, y: h.y, radius: reach, color, friendly: true });
      else explode(world, h.x, h.y, reach, h.body.maxHull * 0.22 + 20, color, true, h.sourceId);
      scatter(world, h.body, h, h.sourceId);
    } else if (h.nextPop <= 0) {
      h.nextPop = WRECK.pop;
      const [a, r] = [world.rng.range(0, Math.PI * 2), radius * world.rng.range(0.2, 0.9)];
      world.bus.emit('hullBurst', { x: h.x + Math.cos(a) * r, y: h.y + Math.sin(a) * r, size: radius * world.rng.range(0.35, 0.7) });
    }
  }

  private wreck(world: World, w: Wreck, dt: number): void {
    w.age += dt;
    const drag = Math.exp(-WRECK.drag * dt);
    w.vx *= drag;
    w.vy *= drag;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.angle += w.spin * dt;
    if (w.damage === 0 || Math.hypot(w.vx, w.vy) < WRECK.harmless) return;
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active' || w.hit.has(a.id)) continue;
      if (Math.hypot(a.x - w.x, a.y - w.y) > a.def.radius + w.radius) continue;
      w.hit.add(a.id);
      world.bus.emit('hullBurst', { x: w.x, y: w.y, size: w.radius * 1.4 });
      damageAlien(world, a, {
        damage: w.damage * (a.def.boss ? WRECK.boss : 1), knockback: 170, spin: 5, stagger: 0.3,
        fromX: w.x - w.vx * 0.05, fromY: w.y - w.vy * 0.05, ignoresShield: true, sourceId: w.sourceId,
      });
      w.vx *= WRECK.dull;
      w.vy *= WRECK.dull;
      w.damage *= WRECK.dull;
    }
  }
}

function keep<T>(list: T[], alive: (item: T) => boolean): void {
  const left = list.filter(alive);
  if (left.length < list.length) list.splice(0, list.length, ...left);
}
