/**
 * What the Wreckers' tools do while they are in use: cables haul ships, magnets
 * hold rocks and let them fly, beams protect and burn, jaws swallow. Every tool
 * has an answer: shoot the cable, shoot the rock, go around the beam (or take
 * the Welder first), feed the jaws a fuel pod.
 */
import { BEAM, HOOK, JAWS, MAGNET } from '../../config/wreckers';
import { angleDiff, clamp, dist, distToSegment } from '../../core/math';
import { damageAlien, damageShip } from '../combat';
import type { Alien, Grip, Ship } from '../types';
import type { StepContext, System, World } from '../World';

/** The jaws of a Crusher stand open: it pulls, and it can be hurt. */
export const jawsOpen = (a: Alien): boolean => a.def.behaviour === 'crusher' && a.actionState === 'windup';

export class WreckerSystem implements System {
  update(world: World, { dt }: StepContext): void {
    for (const a of world.aliens) if (a.ward > 0) a.ward -= dt;
    for (const a of world.aliens) {
      if (!a.alive || a.phase !== 'active') continue;
      if (a.grip) {
        const holds = a.emp <= 0 && a.frozen <= 0 && a.berserk <= 0 && this[a.grip.kind](world, a, a.grip, dt);
        if (!holds) letGo(a);
      }
      if (jawsOpen(a) && a.frozen <= 0) this.jaws(world, a, dt);
    }
  }

  // Each tool returns false once it lets go.

  private cable(world: World, a: Alien, g: Grip, dt: number): boolean {
    const s = world.ships.find((o) => o.id === g.id && o.status === 'active');
    if (!s || (g.left -= dt) <= 0) return false;
    if (s.dash || this.cut(world, a, s, g)) {
      world.bus.emit('cableCut', { x: (a.x + s.x) / 2, y: (a.y + s.y) / 2 });
      return false;
    }
    g.length = Math.max(HOOK.short, g.length - HOOK.wind * dt);
    const d = Math.max(1, dist(a.x, a.y, s.x, s.y));
    const tight = clamp((d - g.length) / 90, 0, 1);
    const k = (HOOK.drag * tight * dt) / d;
    s.x += (a.x - s.x) * k;
    s.y += (a.y - s.y) * k;
    return true;
  }

  /** Gunfire that crosses the cable, from anyone on the player's side. */
  private cut(world: World, a: Alien, s: Ship, g: Grip): boolean {
    for (const p of world.projectiles) {
      if (p.team !== 'hero' || p.life <= 0 || p.hitIds.includes(-a.id) || distToSegment(p.x, p.y, a.x, a.y, s.x, s.y) > HOOK.width + p.radius) continue;
      // A hit like any other for the pilot's aim.
      if (p.hitIds.length === 0 && p.ownerId === world.player.id && p.kind === world.player.def.weapon.kind) world.stats.shotsHit++;
      p.hitIds.push(-a.id);
      g.hull -= p.damage;
    }
    return g.hull <= 0;
  }

  private magnet(world: World, a: Alien, g: Grip, dt: number): boolean {
    const r = world.hazards.rocks.find((o) => o.id === g.id);
    // Shot to pieces while it was still aiming.
    if (!r) return false;
    const reach = a.def.radius + r.radius + 14;
    const at = { x: a.x + Math.cos(a.angle) * reach, y: a.y + Math.sin(a.angle) * reach };
    const near = Math.min(1, 9 * dt);
    r.x += (at.x - r.x) * near;
    r.y += (at.y - r.y) * near;
    r.vx = a.vx;
    r.vy = a.vy;
    if (dist(r.x, r.y, at.x, at.y) > 40) return true;
    if ((g.left -= dt) > 0) return true;
    const t = this.quarry(world, a);
    if (!t) return false;
    const flight = dist(r.x, r.y, t.x, t.y) / MAGNET.speed;
    const aim = Math.atan2(t.y + t.vy * flight * 0.6 - r.y, t.x + t.vx * flight * 0.6 - r.x);
    Object.assign(r, { vx: Math.cos(aim) * MAGNET.speed, vy: Math.sin(aim) * MAGNET.speed, spin: 5, thrown: MAGNET.thrown, thrownBy: null, punch: a.def.damage });
    world.bus.emit('rockThrown', { x: r.x, y: r.y });
    return false;
  }

  private beam(world: World, a: Alien, g: Grip, dt: number): boolean {
    const o = world.aliens.find((f) => f.id === g.id && f.alive);
    if (!o || dist(a.x, a.y, o.x, o.y) > BEAM.reach * 1.25) return false;
    o.ward = 0.1;
    if ((g.left -= dt) > 0) return true;
    for (const s of world.ships) {
      if (s.status !== 'active' || distToSegment(s.x, s.y, a.x, a.y, o.x, o.y) > BEAM.width + s.def.radius * 0.7) continue;
      g.left = BEAM.every;
      damageShip(world, s, a.def.damage);
      world.bus.emit('arc', { points: [{ x: a.x, y: a.y }, { x: s.x, y: s.y }, { x: o.x, y: o.y }] });
    }
    return true;
  }

  private jaws(world: World, a: Alien, dt: number): void {
    const { hazards: field } = world;
    /** Draws something in front of the jaws closer. True once it is between them. */
    const pull = (o: { x: number; y: number }, radius: number): boolean => {
      const dx = a.x - o.x;
      const dy = a.y - o.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d > JAWS.reach || Math.abs(angleDiff(a.angle, Math.atan2(-dy, -dx))) > JAWS.halfAngle) return false;
      const k = (JAWS.pull * (1.2 - d / JAWS.reach) * dt) / d;
      o.x += dx * k;
      o.y += dy * k;
      return d < a.def.radius + radius;
    };
    for (const r of field.rocks) if (!r.comet) pull(r, 0);
    for (const s of world.ships) {
      if (s.status !== 'active' || !pull(s, s.def.radius * 0.85)) continue;
      damageShip(world, s, a.def.damage);
      s.vx += Math.cos(a.angle) * 620;
      s.vy += Math.sin(a.angle) * 620;
      this.shut(a, a.def.attackCooldown);
      return;
    }
    for (const d of [...field.devices]) {
      if (d.kind !== 'fuel' || !pull(d, 8)) continue;
      field.remove(d);
      this.shut(a, 1.4);
      world.bus.emit('swallowed', { x: a.x, y: a.y });
      world.bus.emit('explosion', { x: a.x + Math.cos(a.angle) * a.def.radius, y: a.y + Math.sin(a.angle) * a.def.radius, radius: 190, color: 0xffa040, friendly: true });
      damageAlien(world, a, { damage: a.maxHull * JAWS.pod, inside: true, knockback: 0, spin: 0, stagger: 0, fromX: a.x, fromY: a.y, sourceId: d.by ?? world.player.id, heavy: true });
      return;
    }
  }

  private shut(a: Alien, rest: number): void {
    a.actionState = 'idle';
    a.attackTimer = Math.max(a.attackTimer, rest);
  }

  private quarry(world: World, a: Alien): Ship | undefined {
    const active = world.activeShips();
    return a.hunter && world.player.status === 'active' ? world.player : (active.find((s) => s.id === a.targetId) ?? active[0]);
  }
}

/** The tool comes free, and it takes a while until it can be used again. */
function letGo(a: Alien): void {
  a.grip = null;
  a.attackTimer = Math.max(a.attackTimer, a.def.attackCooldown);
}

/** A hook that has hit something. One cable per ship is enough. */
export function hookOn(world: World, a: Alien, s: Ship): void {
  if (world.aliens.some((o) => o.alive && o.grip?.kind === 'cable' && o.grip.id === s.id)) return;
  a.grip = { kind: 'cable', id: s.id, left: HOOK.hold, hull: HOOK.hull, length: dist(a.x, a.y, s.x, s.y) };
  world.bus.emit('hooked', { x: s.x, y: s.y, player: s === world.player });
}
