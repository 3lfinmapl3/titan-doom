/**
 * Damage rules shared by every system that hurts something.
 *
 * - Hits push aliens back, spin them and briefly stop them firing, so every
 *   shot visibly lands (no damage numbers).
 * - Juggernaut shields block frontal hits; shield strength drops 10% for each
 *   10% of hull lost, is gone at 10% hull, and switches off under EMP.
 * - Burning aliens take damage over time and can't be healed.
 * - Big aliens explode on death and the blast hurts nearby aliens only. A blast
 *   can kill more big aliens and chain; it always ends because an alien is
 *   marked dead before its own blast goes off.
 * - A Crusher's shell turns most of any hit away, except into its open jaws; a
 *   Welder's beam does the same for whoever it is on.
 * - Kills feed rewards, the Command meter, drops and kill cam cues.
 */
import { ALIENS } from '../config/aliens';
import { BEAM, JAWS } from '../config/wreckers';
import { EXP_PER_KILL_COST } from '../config/levels';
import { pilotSkill } from '../config/pilots';
import { DROP_CHANCE, DROP_LIFETIME, POWERUPS, REPAIR_DROP, type PowerUpKind } from '../config/powerups';
import { COMMAND_MAX, COMMAND_PER_COST } from '../config/squad';
import { angleDiff, clamp, dist } from '../core/math';
import { breakUp, scatter } from './systems/wreckage';
import { jawsOpen } from './systems/wreckers';
import type { Alien, EntityId, Ship } from './types';
import type { World } from './World';

/** Both the player and a wingman must have hit an alien this recently for a joint kill. */
const JOINT_WINDOW = 3;

/** Share of damage the Leviathan's head takes while body segments remain. */
const SERPENT_ARMOUR = 0.2;

/** Kills in quick succession that make a chain worth watching. */
const CHAIN = 6;

export interface HitProps {
  damage: number;
  knockback: number;
  spin: number;
  stagger: number;
  /** Where the hit came from (for shield direction and push direction). */
  fromX: number;
  fromY: number;
  /** Explosions, beams and armour-piercing rounds wrap around shields. */
  ignoresShield?: boolean;
  /** From within: no armour helps (a Crusher that swallowed a pod). */
  inside?: boolean;
  /** Multiplier on damage dealt to the shield itself (Hammer: 3). */
  shieldBreak?: number;
  burn?: { dps: number; seconds: number } | null;
  emp?: number;
  /** Ship that caused it, for kill credit. */
  sourceId?: EntityId | null;
  /** Heavy shot: adds hit-stop. */
  heavy?: boolean;
}

/** Current shield strength 0..1 for shielded aliens. */
export function shieldStrength(a: Alien): number {
  if (!a.def.shield || a.emp > 0) return 0;
  const frac = a.hull / a.maxHull;
  if (frac <= 0.1) return 0;
  const lostTenths = Math.floor((1 - frac) * 10 + 1e-9);
  return clamp(1 - lostTenths * 0.1, 0, 1);
}

/** True when a hit from (fromX, fromY) lands on the alien's frontal shield. */
export function hitsShield(a: Alien, fromX: number, fromY: number): boolean {
  if (!a.def.shield || shieldStrength(a) <= 0) return false;
  const incoming = Math.atan2(fromY - a.y, fromX - a.x);
  return Math.abs(angleDiff(a.angle, incoming)) < a.def.shield.halfAngle;
}

/** What a Crusher's shell lets through. Only its open jaws, or a system failure, leave it bare. */
function throughShell(a: Alien, hit: HitProps): number {
  if (a.emp > 0) return 1;
  if (jawsOpen(a) && Math.abs(angleDiff(a.angle, Math.atan2(hit.fromY - a.y, hit.fromX - a.x))) < JAWS.halfAngle) return JAWS.inside;
  return hit.ignoresShield ? JAWS.blast : Math.min(1, JAWS.leak * (hit.shieldBreak ?? 1));
}

export function damageAlien(world: World, a: Alien, hit: HitProps): void {
  if (!a.alive || a.phase !== 'active') return;

  let damage = hit.damage;
  let shielded = false;
  if (!hit.ignoresShield && hitsShield(a, hit.fromX, hit.fromY)) {
    const s = shieldStrength(a);
    const leak = a.def.shield?.leak ?? 1;
    const breaker = hit.shieldBreak ?? 1;
    damage *= Math.min(1, (leak + (1 - leak) * (1 - s)) * breaker);
    shielded = true;
  }
  // Leviathan's head is armoured while any of its body is left.
  if (a.def.behaviour === 'serpent' && world.aliens.some((o) => o.alive && o.owner === a.id)) {
    damage *= SERPENT_ARMOUR;
    shielded = true;
  }

  if (a.def.behaviour === 'crusher' && !hit.inside) {
    const through = throughShell(a, hit);
    damage *= through;
    shielded ||= through < 1;
  }
  if (a.ward > 0 && !hit.inside) {
    damage *= BEAM.leak;
    shielded = true;
  }

  a.hull -= damage;
  a.flash = 0.08;
  if (hit.burn) {
    a.burn = Math.max(a.burn, hit.burn.seconds);
    a.burnDps = Math.max(a.burnDps, hit.burn.dps);
  }
  if (hit.emp) a.emp = Math.max(a.emp, hit.emp);

  // Push away from the hit source, scaled down by mass.
  const d = Math.max(1, dist(hit.fromX, hit.fromY, a.x, a.y));
  const push = ((shielded ? 0.4 : 1) * hit.knockback) / a.def.mass;
  a.vx += ((a.x - hit.fromX) / d) * push;
  a.vy += ((a.y - hit.fromY) / d) * push;
  a.spin += ((world.rng.chance(0.5) ? 1 : -1) * hit.spin) / Math.sqrt(a.def.mass);
  a.stagger = Math.max(a.stagger, hit.stagger / Math.sqrt(a.def.mass));

  const fromPlayer = hit.sourceId === world.player.id;
  if (fromPlayer) a.hitByPlayer = world.time;
  else if (hit.sourceId != null && world.ships.some((s) => s.id === hit.sourceId)) a.hitByWing = world.time;
  if (hit.heavy && fromPlayer) world.director.current.heavyHits++;
  if (hit.heavy) world.bus.emit('hitStop', { ms: 45 });

  world.bus.emit('alienHit', { id: a.id, x: a.x, y: a.y, damage, shielded });
  if (a.hull <= 0) killAlien(world, a, hit.sourceId ?? null);
}

export function killAlien(world: World, a: Alien, sourceId: EntityId | null, opts: { noBlast?: boolean } = {}): void {
  if (!a.alive) return;
  a.alive = false;
  const byHero = sourceId !== null && world.ships.some((s) => s.id === sourceId);
  const byPlayer = sourceId === world.player.id;
  const isBoss = !!a.def.boss;

  world.stats.kills++;
  if (a.waveId === world.wave.number) world.wave.killed++;
  world.stats.expEarned += Math.round(a.def.cost * EXP_PER_KILL_COST);
  world.squad.meter = Math.min(COMMAND_MAX, world.squad.meter + Math.max(2, a.def.cost * COMMAND_PER_COST));

  const seg = world.director.current;
  if (a.def.big && byHero) seg.bigKilledByHeroes++;
  if ((a.def.heal || a.def.behaviour === 'welder') && byHero) {
    seg.medicsKilled++;
    world.stats.supportKills++;
  }
  if (byHero && world.time - a.hitByPlayer < JOINT_WINDOW && world.time - a.hitByWing < JOINT_WINDOW) world.team.jointKills++;
  if (byPlayer && a.targetId !== null && world.ships.some((s) => s.id === a.targetId && s !== world.player && s.status === 'active')) {
    world.team.coverKills++;
  }

  world.bus.emit('alienKilled', {
    id: a.id, type: a.def.id, x: a.x, y: a.y, radius: a.def.radius, color: a.def.color, byPlayer, boss: isBoss,
  });

  // Kill cam cues (the scene applies cooldown and settings).
  if (isBoss) world.bus.emit('killCam', { x: a.x, y: a.y, reason: 'boss', note: a.def.name.toUpperCase() });
  else if (a.def.big && byPlayer) world.bus.emit('killCam', { x: a.x, y: a.y, reason: 'bigKill', note: a.def.name.toUpperCase() });
  if (byPlayer) {
    world.multi.count = world.multi.timer > 0 ? world.multi.count + 1 : 1;
    world.multi.timer = 0.7;
    world.stats.bestMultiKill = Math.max(world.stats.bestMultiKill, world.multi.count);
    if (world.multi.count === CHAIN) world.bus.emit('killCam', { x: a.x, y: a.y, reason: 'multiKill', note: `${CHAIN} IN ONE GO` });
  }
  if (a.def.big) world.bus.emit('hitStop', { ms: isBoss ? 120 : 60 });

  spawnDrops(world, a);
  spill(world, a);

  // Multi-part bosses: followers close the gap; killing the head kills the body.
  for (const o of world.aliens) {
    if (!o.alive) continue;
    if (o.link === a.id) o.link = a.owner === null ? null : a.link;
    if (o.owner === a.id) killAlien(world, o, sourceId);
  }

  if (opts.noBlast) scatter(world, a, a, sourceId);
  // What splits in two does it at once; everything else burns first (systems/wreckage.ts).
  else if (a.def.splitsInto && !isBoss) {
    if (a.def.deathBlast) explode(world, a.x, a.y, a.def.deathBlast, a.maxHull * 0.22 + 20, a.def.color, true, sourceId);
    scatter(world, a, a, sourceId);
  }
  else if (a.def.deathBlast || a.def.big || isBoss) breakUp(world, a, sourceId);

  // After the blast, so a splitter's own explosion doesn't kill its children.
  if (a.def.splitsInto) {
    const child = ALIENS[a.def.splitsInto.id];
    for (let i = 0; i < a.def.splitsInto.count; i++) {
      const ang = (i / a.def.splitsInto.count) * Math.PI * 2 + world.rng.range(-0.3, 0.3);
      const c = world.spawnAlien(child, a.x + Math.cos(ang) * 14, a.y + Math.sin(ang) * 14, { waveId: null, warping: false, angle: ang });
      c.vx = Math.cos(ang) * 260;
      c.vy = Math.sin(ang) * 260;
      c.attackTimer = 0.8;
    }
  }
}

function spawnDrops(world: World, a: Alien): void {
  if (world.rng.chance(a.def.techChance)) {
    world.drops.push({ id: world.newId(), kind: 'tech', x: a.x, y: a.y, life: 14 });
    world.bus.emit('dropSpawned', { id: world.drops[world.drops.length - 1]!.id, kind: 'tech', x: a.x, y: a.y });
  }
  if (a.def.id === 'spawn') return;
  if (repairDue(world, a)) {
    world.level.repairs++;
    dropPowerUp(world, 'repair', a.x - 20, a.y);
  }
  const chance = DROP_CHANCE * (a.def.big ? 3 : 1);
  if (!world.rng.chance(chance)) return;
  const kinds = Object.values(POWERUPS);
  const total = kinds.reduce((s, k) => s + k.weight, 0);
  let roll = world.rng.next() * total;
  let kind: PowerUpKind = 'repair';
  for (const k of kinds) {
    roll -= k.weight;
    if (roll <= 0) {
      kind = k.kind;
      break;
    }
  }
  dropPowerUp(world, kind, a.x + 20, a.y);
}

/** Everything a Snatcher stole is back in space. */
function spill(world: World, a: Alien): void {
  a.cargo.splice(0).forEach((kind, i) => {
    const at = { x: a.x + Math.cos(i * 2.1) * 46, y: a.y + Math.sin(i * 2.1) * 46 };
    if (kind === 'turret') world.hazards.add('turret', at);
    else dropPowerUp(world, kind, at.x, at.y);
  });
}

function repairDue(world: World, a: Alien): boolean {
  if (world.drops.filter((d) => d.kind === 'repair').length >= REPAIR_DROP.max) return false;
  if (world.level.repairs >= REPAIR_DROP.perLevel) return false;
  const hurt = world.player.hull < world.player.maxHull * REPAIR_DROP.hurt;
  if (a.def.big && hurt) return true;
  return world.rng.chance((a.def.big ? REPAIR_DROP.big : REPAIR_DROP.small) * (hurt ? REPAIR_DROP.hurtMul : 1));
}

function dropPowerUp(world: World, kind: PowerUpKind, x: number, y: number): void {
  const id = world.newId();
  world.drops.push({ id, kind, x, y, life: DROP_LIFETIME });
  world.bus.emit('dropSpawned', { id, kind, x, y });
}

/** Area blast. `friendly` blasts (hero weapons, alien death explosions) hurt aliens only. */
export function explode(
  world: World, x: number, y: number, radius: number, damage: number, color: number, friendly: boolean, sourceId: EntityId | null = null,
): void {
  world.bus.emit('explosion', { x, y, radius, color, friendly });
  for (const a of world.aliens) {
    if (!a.alive || a.phase !== 'active') continue;
    const d = dist(x, y, a.x, a.y);
    if (d > radius + a.def.radius) continue;
    const falloff = 1 - 0.5 * clamp(d / radius, 0, 1);
    damageAlien(world, a, {
      damage: damage * falloff, knockback: 260 * falloff, spin: 5, stagger: 0.45,
      fromX: x, fromY: y, ignoresShield: true, sourceId,
    });
  }
  if (!friendly) {
    for (const s of world.ships) {
      if (s.status === 'active' && dist(x, y, s.x, s.y) < radius + s.def.radius) damageShip(world, s, damage * 0.6);
    }
  }
}

/** Blast that only hurts hero ships (alien shockwaves). */
export function blastHeroes(world: World, x: number, y: number, radius: number, damage: number, color: number): void {
  world.bus.emit('explosion', { x, y, radius, color, friendly: false });
  for (const s of world.ships) {
    if (s.status !== 'active') continue;
    const d = dist(x, y, s.x, s.y);
    if (d > radius + s.def.radius) continue;
    damageShip(world, s, damage * (1 - 0.5 * clamp(d / radius, 0, 1)));
    const k = 380 / Math.max(1, d);
    s.vx += (s.x - x) * k;
    s.vy += (s.y - y) * k;
  }
}

export function damageShip(world: World, s: Ship, damage: number): void {
  if (s.status !== 'active' || s.shield > 0 || s.guard > 0 || world.calm > 0) return;
  if (s !== world.player) damage *= pilotSkill(s.def.tier).armour;
  s.hull -= damage;
  s.flash = 0.1;
  const isPlayer = s === world.player;
  if (isPlayer) {
    s.hull = Math.max(s.hull, s.maxHull * world.hullFloor);
    world.stats.damageTaken += damage;
    world.stats.hitsTaken++;
    world.director.current.damageTaken += damage;
    world.director.current.hitsTaken++;
  } else s.hull = Math.max(s.hull, s.maxHull * world.wingFloor);
  world.bus.emit('shipHit', { id: s.id, x: s.x, y: s.y, damage });
  if (s.hull > 0) return;

  s.hull = 0;
  s.status = 'wrecked';
  s.alive = false;
  s.firing = false;
  s.charge = 0;
  world.bus.emit('shipDestroyed', { id: s.id, x: s.x, y: s.y, player: isPlayer });
  world.bus.emit('explosion', { x: s.x, y: s.y, radius: 170, color: s.def.color, friendly: true });
  if (isPlayer) world.onPlayerDown();
}
