/**
 * How pilots who aren't the player deal with their surroundings. Aliens steer
 * around rocks as well as their wits allow (config/hazards.ts), hide behind
 * them between shots, and shoot fuel pods that drift next to a ship. The dim
 * ones can be led straight into a mine. Wingmen avoid everything.
 *
 * Runs after the pilots have chosen where to go and only bends their course.
 */
import { MINE, WITS, WIRE, type Wits } from '../../config/hazards';
import type { Device, HazardField, Rock } from '../hazards/HazardField';
import type { Alien } from '../types';
import type { StepContext, System, World } from '../World';

const LOOK_AHEAD = 1.1;
const MIN_LOOK = 130;
/** Sideways push at full skill, units/s². */
const SWERVE = 1100;
const COVER = { search: 430, rock: 52, patience: 0.8, push: 620 } as const;
const SNIPE = { every: 1.4, reach: 780, near: 190, speed: 900 } as const;

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export class HazardSenseSystem implements System {
  private snipe = 3;

  update(world: World, { dt }: StepContext): void {
    const field = world.hazards;
    if (!field.active) return;
    for (const s of world.ships) if (s !== world.player && s.status === 'active') avoid(field, s, s.def.radius, { dodge: 1, wary: true }, dt);
    for (const a of world.aliens) {
      const wits = WITS[a.def.behaviour];
      if (!wits || !a.alive || a.phase !== 'active' || a.def.boss || a.frozen > 0 || a.stagger > 0) continue;
      if (wits.cover && a.attackTimer > COVER.patience) hide(world, field, a, dt);
      if (a.actionState !== 'dash') avoid(field, a, a.def.radius, wits, dt);
    }
    if ((this.snipe -= dt) <= 0) {
      this.snipe = SNIPE.every;
      shootPod(world, field);
    }
  }
}

function avoid(field: HazardField, b: Body, radius: number, wits: Wits, dt: number): void {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 20) return;
  const ux = b.vx / speed;
  const uy = b.vy / speed;
  const look = Math.max(MIN_LOOK, speed * LOOK_AHEAD);
  const dodge = (o: { x: number; y: number }, reach: number): void => {
    const dx = o.x - b.x;
    const dy = o.y - b.y;
    const along = dx * ux + dy * uy;
    if (along < 0 || along > look + reach) return;
    const side = dx * -uy + dy * ux;
    const room = reach + radius + 16;
    if (Math.abs(side) > room) return;
    const k = SWERVE * wits.dodge * (1 - (Math.abs(side) / room) * 0.6) * dt * (side > 0 ? -1 : 1);
    b.vx += -uy * k;
    b.vy += ux * k;
  };
  field.rocks.forEach((r: Rock) => dodge(r, r.radius));
  if (!wits.wary) return;
  for (const d of field.devices as Device[]) {
    if (d.kind === 'mine') dodge(d, MINE.trigger * 0.6 + 20);
    else if (d.kind === 'fuel') dodge(d, 60);
    // Around the nearer pylon, not between them.
    else if (d.kind === 'wire' && d.partner) dodge({ x: (d.x + d.partner.x) / 2, y: (d.y + d.partner.y) / 2 }, WIRE.span / 2);
  }
}

/** Puts a rock between itself and the player while its gun cools down. */
function hide(world: World, field: HazardField, a: Alien, dt: number): void {
  const p = world.player;
  let best: number = COVER.search;
  let spot: { x: number; y: number } | null = null;
  for (const r of field.rocks) {
    if (r.radius < COVER.rock || r.comet) continue;
    const d = Math.max(1, Math.hypot(r.x - p.x, r.y - p.y));
    const at = { x: r.x + ((r.x - p.x) / d) * (r.radius + a.def.radius + 16), y: r.y + ((r.y - p.y) / d) * (r.radius + a.def.radius + 16) };
    const way = Math.hypot(at.x - a.x, at.y - a.y);
    if (way < best) [best, spot] = [way, at];
  }
  if (!spot || best < 8) return;
  const k = (COVER.push * dt) / best;
  a.vx += (spot.x - a.x) * k;
  a.vy += (spot.y - a.y) * k;
}

/** One clever alien at a time turns a fuel pod next to a ship against it. */
function shootPod(world: World, field: HazardField): void {
  const p = world.player;
  if (p.status !== 'active') return;
  const pod = field.devices.find((d) => d.kind === 'fuel' && Math.hypot(d.x - p.x, d.y - p.y) < SNIPE.near);
  if (!pod) return;
  const gunner = world.aliens.find((a) => a.alive && a.phase === 'active' && !a.def.boss && WITS[a.def.behaviour]?.sniper && a.stagger <= 0 && a.attackTimer < 1 && Math.hypot(a.x - pod.x, a.y - pod.y) < SNIPE.reach);
  if (!gunner) return;
  const angle = Math.atan2(pod.y - gunner.y, pod.x - gunner.x);
  gunner.angle = angle;
  gunner.attackTimer = gunner.def.attackCooldown;
  const at = { x: gunner.x + Math.cos(angle) * gunner.def.radius, y: gunner.y + Math.sin(angle) * gunner.def.radius };
  world.spawnProjectile({
    team: 'alien', kind: 'laser', ...at, vx: Math.cos(angle) * SNIPE.speed, vy: Math.sin(angle) * SNIPE.speed, life: 2, radius: 9, damage: gunner.def.damage,
    pierceLeft: 0, homing: 0, targetId: null, splash: 0, chain: 0, chainRange: 0, knockback: 0, spin: 0, stagger: 0, ownerId: gunner.id,
  });
  world.bus.emit('shotFired', { team: 'alien', kind: 'laser', ...at, angle, shipId: null });
}
