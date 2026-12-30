/**
 * Moves the hazard field and works out what hits what. The rules are the same
 * for everyone:
 *
 * - Rocks stop shots. Weak shots chip small ones; big ones shrug them off until
 *   something heavier comes along. A broken rock throws fragments on.
 * - Flying into a rock costs hull and speed. Heavy aliens go straight through.
 * - Blasts throw rocks, and a thrown rock is a weapon.
 * - Mines, pods, wires, wells and turrets don't care whose side anyone is on.
 *
 * Runs after projectiles move and before they hit ships, so cover works.
 */
import { ALIENS } from '../../config/aliens';
import { COMET, FUEL, KNOCK, MINE, ROCK, TRAP_KILL_BONUS, TURRET, WELL, WIRE } from '../../config/hazards';
import { EXP_PER_KILL_COST } from '../../config/levels';
import { clamp, distToSegment } from '../../core/math';
import { damageAlien, damageShip, explode, type HitProps } from '../combat';
import type { Device, HazardField, Rock } from '../hazards/HazardField';
import type { Alien, EntityId, Projectile, Ship } from '../types';
import type { StepContext, System, World } from '../World';

/** The drawn rock is ragged: this much of it is solid. */
const SOLID = 0.82;
/** Aliens this heavy smash rocks instead of bouncing off. */
const PLOUGH_MASS = 4;
const BUMP_GAP = 0.35;
/** Shots that pass over rocks or deal with their surroundings themselves. */
const UNSTOPPABLE: ReadonlySet<Projectile['kind']> = new Set(['bomb', 'stormOrb']);
const HARD_HIT: HitProps = { damage: 0, knockback: 0, spin: 4, stagger: 0.35, fromX: 0, fromY: 0, ignoresShield: true };

const solidAlien = (a: Alien): boolean => a.alive && a.phase === 'active';
const boss = (a: Alien): boolean => !!a.def.boss || !!a.def.bossOnly;

export class HazardSystem implements System {
  private attached = false;
  private bump = 0;

  update(world: World, { dt }: StepContext): void {
    const field = world.hazards;
    if (!this.attached) this.attach(world, field);
    if (!field.active) return;
    this.bump -= dt;
    field.update(dt);
    for (const r of [...field.rocks]) if (field.rocks.includes(r)) this.rock(world, field, r, dt);
    this.shots(world, field, dt);
    for (const d of [...field.devices]) if (field.devices.includes(d)) this.device(world, field, d, dt);
  }

  private attach(world: World, field: HazardField): void {
    this.attached = true;
    world.bus.on('explosion', (e) => this.blastWave(world, field, e));
    world.bus.on('alienKilled', (e) => {
      if (!field.striking) return;
      field.kills++;
      world.stats.trapKills++;
      world.stats.expEarned += Math.round(ALIENS[e.type].cost * EXP_PER_KILL_COST * TRAP_KILL_BONUS);
      world.bus.emit('trapKill', { x: e.x, y: e.y });
    });
  }

  // ---------------------------------------------------------------- rocks

  private rock(world: World, field: HazardField, r: Rock, dt: number): void {
    r.age += dt;
    r.flash = Math.max(0, r.flash - dt);
    r.thrown = Math.max(0, r.thrown - dt);
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.angle += r.spin * dt;
    if (!r.comet && Math.hypot(r.vx, r.vy) > ROCK.drift) {
      const drag = Math.exp(-0.55 * dt);
      r.vx *= drag;
      r.vy *= drag;
    }
    for (const s of world.ships) if (s.status === 'active') this.shipKnock(world, field, r, s);
    for (const a of world.aliens) {
      if (!solidAlien(a)) continue;
      if (Math.hypot(a.x - r.x, a.y - r.y) >= r.radius * SOLID + a.def.radius * 0.9) continue;
      if (a.def.mass >= PLOUGH_MASS || boss(a)) {
        this.shatter(world, field, r, null, a.vx, a.vy);
        return;
      }
      this.alienKnock(world, field, r, a);
    }
    if (!r.comet) return;
    for (const o of [...field.rocks]) if (!o.comet && Math.hypot(o.x - r.x, o.y - r.y) < (o.radius + r.radius) * SOLID) this.shatter(world, field, o, null, r.vx, r.vy);
  }

  /** Pushes a body out of a rock and takes the speed it hit with. Returns that speed, or 0. */
  private bounce(r: Rock, b: { x: number; y: number; vx: number; vy: number }, radius: number, share: number): number {
    const dx = b.x - r.x;
    const dy = b.y - r.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const reach = r.radius * SOLID + radius;
    if (d >= reach) return 0;
    const nx = dx / d;
    const ny = dy / d;
    b.x = r.x + nx * reach;
    b.y = r.y + ny * reach;
    const into = (b.vx - r.vx) * nx + (b.vy - r.vy) * ny;
    if (into >= 0) return 0;
    b.vx -= nx * into * 1.5;
    b.vy -= ny * into * 1.5;
    if (!r.comet) {
      r.vx += nx * into * share;
      r.vy += ny * into * share;
      r.spin = clamp(r.spin + (nx * b.vy - ny * b.vx > 0 ? 0.5 : -0.5), -1.6, 1.6);
    }
    return -into;
  }

  private shipKnock(world: World, field: HazardField, r: Rock, s: Ship): void {
    const isPlayer = s === world.player;
    // A small rock can be sent flying by ramming it.
    const hit = this.bounce(r, s, s.def.radius, clamp(26 / r.radius, 0.25, 0.7));
    if (hit <= 60) return;
    if (isPlayer) {
      if (this.bump > 0) return;
      this.bump = BUMP_GAP;
      field.bumps++;
      if (!r.comet) Object.assign(r, { thrown: 1.2, thrownBy: s.id });
    }
    const damage = r.comet ? COMET.shipDamage : r.punch > 0 && r.thrown > 0 ? r.punch : KNOCK.ship * clamp(hit / 260, 0.6, 2);
    this.hurtShip(world, field, s, isPlayer ? damage : damage * KNOCK.wingman);
    r.punch = 0;
    if (r.comet) this.shatter(world, field, r, null, r.vx, r.vy);
  }

  private alienKnock(world: World, field: HazardField, r: Rock, a: Alien): void {
    const thrown = r.thrown > 0;
    const hit = this.bounce(r, a, a.def.radius * 0.9, 0.2 * a.def.mass);
    const damage = r.comet ? COMET.alienDamage : Math.max(0, hit - KNOCK.safe) * KNOCK.alien * clamp(r.radius / 55, 0.6, 1.6) * (thrown ? KNOCK.thrown : 1);
    if (damage <= 0) return;
    this.strike(field, () => damageAlien(world, a, { ...HARD_HIT, damage, knockback: 60, fromX: r.x, fromY: r.y, sourceId: thrown ? r.thrownBy : null }));
    if (r.comet) this.shatter(world, field, r, null, r.vx, r.vy);
  }

  private shatter(world: World, field: HazardField, r: Rock, by: EntityId | null, dx: number, dy: number): void {
    const i = field.rocks.indexOf(r);
    if (i < 0) return;
    field.rocks.splice(i, 1);
    world.bus.emit('rockBroken', { x: r.x, y: r.y, radius: r.radius, look: r.look, comet: r.comet });
    if (r.radius < ROCK.splitRadius || r.comet) return;
    const go = Math.atan2(dy, dx);
    const n = r.radius > 76 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const a = go + (k - (n - 1) / 2) * 0.8 + field.rng.range(-0.2, 0.2);
      const v = field.rng.range(190, 290);
      const radius = r.radius * ROCK.fragment * field.rng.range(0.85, 1.1);
      field.addRock({
        x: r.x + Math.cos(a) * r.radius * 0.5, y: r.y + Math.sin(a) * r.radius * 0.5, vx: r.vx + Math.cos(a) * v, vy: r.vy + Math.sin(a) * v,
        radius, look: r.look, spin: field.rng.range(-3, 3), thrown: 1.3, thrownBy: by,
      });
    }
  }

  private wear(world: World, field: HazardField, r: Rock, damage: number, by: EntityId | null, dx: number, dy: number): void {
    r.hull -= damage < ROCK.armour && r.radius >= ROCK.bigRadius ? damage * ROCK.leak : damage;
    r.flash = 0.07;
    if (r.hull <= 0) this.shatter(world, field, r, by, dx, dy);
  }

  // ---------------------------------------------------------------- shots

  private shots(world: World, field: HazardField, dt: number): void {
    const wells = field.devices.filter((d) => d.kind === 'well');
    for (const p of world.projectiles) {
      if (p.life <= 0 || UNSTOPPABLE.has(p.kind)) continue;
      for (const w of wells) pull(w, p, WELL.shot, dt);
      const back = { x: p.x - p.vx * dt, y: p.y - p.vy * dt };
      const near = (x: number, y: number, reach: number): boolean => distToSegment(x, y, back.x, back.y, p.x, p.y) < reach;
      const target = field.devices.find((d) => (d.kind === 'fuel' || d.kind === 'mine' || d.kind === 'wire') && near(d.x, d.y, FUEL.radius + Math.min(p.radius, 14)));
      if (target) {
        this.stop(world, p);
        this.wearDevice(world, field, target, p.damage, p.ownerId);
        continue;
      }
      for (const r of [...field.rocks]) {
        if (p.hitIds.includes(r.id) || !near(r.x, r.y, r.radius * SOLID + Math.min(p.radius, 10))) continue;
        const damage = p.kind === 'breaker' ? r.hull : p.damage;
        this.wear(world, field, r, damage, p.ownerId, p.vx, p.vy);
        world.bus.emit('rockHit', { x: p.x, y: p.y, look: r.look });
        if (p.kind === 'breaker' || p.pierceLeft > 0) {
          p.hitIds.push(r.id);
          if (p.kind !== 'breaker') p.pierceLeft--;
          continue;
        }
        if (p.splash > 0) explode(world, p.x, p.y, p.splash, p.damage, 0xffa040, true, p.ownerId);
        this.stop(world, p);
        break;
      }
    }
  }

  /** Shots spent on the scenery don't count against the pilot's aim. */
  private stop(world: World, p: Projectile): void {
    if (p.ownerId === world.player.id && p.hitIds.length === 0 && (p.kind === 'pulse' || p.kind === world.player.def.weapon.kind)) world.stats.shotsFired = Math.max(0, world.stats.shotsFired - 1);
    p.life = 0;
  }

  // ---------------------------------------------------------------- blasts

  /** Any explosion throws rocks and sets off what is near it. */
  private blastWave(world: World, field: HazardField, e: { x: number; y: number; radius: number; friendly: boolean }): void {
    if (!field.active) return;
    const by = field.credit ?? (e.friendly ? world.player.id : null);
    for (const r of [...field.rocks]) {
      const d = Math.max(1, Math.hypot(r.x - e.x, r.y - e.y));
      if (d > e.radius + r.radius || r.comet) continue;
      const k = 1 - (d / (e.radius + r.radius)) * 0.7;
      const push = (430 * k * 60) / r.radius;
      r.vx += ((r.x - e.x) / d) * push;
      r.vy += ((r.y - e.y) / d) * push;
      r.thrown = 1.6;
      r.thrownBy = by;
      this.wear(world, field, r, e.radius * 0.22 * k, by, r.x - e.x, r.y - e.y);
    }
    for (const d of field.devices) {
      if ((d.kind !== 'fuel' && d.kind !== 'mine') || d.seeks || Math.hypot(d.x - e.x, d.y - e.y) > e.radius + FUEL.radius) continue;
      // One after another, so a chain can be seen running.
      if (d.fuse === null) d.by = by;
      d.fuse = Math.min(d.fuse ?? FUEL.chain, FUEL.chain);
    }
  }

  private blow(world: World, field: HazardField, d: Device, spec: { blast: number; shipDamage: number; alienDamage: number }, color: number): void {
    field.remove(d);
    const before = field.credit;
    field.credit = d.by;
    this.strike(field, () => explode(world, d.x, d.y, spec.blast, spec.alienDamage, color, true, d.by));
    field.credit = before;
    for (const s of world.ships) {
      const away = Math.max(1, Math.hypot(s.x - d.x, s.y - d.y));
      if (s.status !== 'active' || away > spec.blast * (d.kind === 'mine' ? 1.3 : 1) + s.def.radius) continue;
      s.vx += ((s.x - d.x) / away) * 420;
      s.vy += ((s.y - d.y) / away) * 420;
      this.hurtShip(world, field, s, s === world.player ? spec.shipDamage : spec.shipDamage * KNOCK.wingman);
    }
  }

  // ---------------------------------------------------------------- devices

  private wearDevice(world: World, field: HazardField, d: Device, damage: number, by: EntityId | null): void {
    // The first mine of the story can't be shot down.
    if (d.seeks) return;
    d.hull -= damage;
    if (d.hull > 0) return;
    d.by = by;
    if (d.kind === 'wire') {
      field.remove(d);
      world.bus.emit('explosion', { x: d.x, y: d.y, radius: 60, color: 0xffd23c, friendly: true });
    } else d.fuse = 0;
  }

  private device(world: World, field: HazardField, d: Device, dt: number): void {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rest = Math.max(0, d.rest - dt);
    if (d.kind === 'mine') this.mine(world, field, d, dt);
    else if (d.kind === 'fuel') {
      if (d.fuse !== null && (d.fuse -= dt) <= 0) this.blow(world, field, d, FUEL, 0xff9a3c);
    } else if (d.kind === 'wire') {
      // Each pair is handled once.
      if (d.partner && d.id < d.partner.id) this.wire(world, field, d, d.partner);
    } else if (d.kind === 'well') this.well(world, field, d, dt);
    else this.turret(world, d, dt);
  }

  private mine(world: World, field: HazardField, m: Device, dt: number): void {
    const p = world.player;
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (m.seeks) {
      // Unhurried up close, but it gains speed the longer it chases, so nobody outruns it for long.
      const speed = clamp(d * 0.55, 150 + m.age * 40, 700);
      m.x += (dx / d) * speed * dt;
      m.y += (dy / d) * speed * dt;
    }
    if (m.fuse === null) {
      if (p.status === 'active' && d < (m.seeks ? MINE.seekTrigger : MINE.trigger)) {
        m.fuse = MINE.fuse;
        m.by = p.id;
      } else if (!m.seeks && world.aliens.some((a) => solidAlien(a) && Math.hypot(a.x - m.x, a.y - m.y) < MINE.trigger * 0.6 + a.def.radius)) m.fuse = MINE.fuse;
      return;
    }
    if ((m.fuse -= dt) > 0) return;
    if (m.by === p.id && d < MINE.blast * 1.3) field.tripped++;
    if (m.seeks) world.bus.emit('killCam', { x: m.x, y: m.y, reason: 'story' });
    this.blow(world, field, m, MINE, 0xff6a2a);
  }

  private wire(world: World, field: HazardField, a: Device, b: Device): void {
    if (a.rest > 0) return;
    const crossing = (o: { x: number; y: number }, radius: number): boolean => distToSegment(o.x, o.y, a.x, a.y, b.x, b.y) < WIRE.width + radius * 0.8;
    const snap = (o: { x: number; y: number }): void => {
      a.rest = b.rest = WIRE.rest;
      world.bus.emit('arc', { points: [{ x: a.x, y: a.y }, { x: o.x, y: o.y }, { x: b.x, y: b.y }] });
    };
    for (const s of world.ships) {
      if (s.status !== 'active' || !crossing(s, s.def.radius)) continue;
      snap(s);
      if (s === world.player) s.jam = Math.max(s.jam, WIRE.jam);
      this.hurtShip(world, field, s, s === world.player ? WIRE.shipDamage : WIRE.shipDamage * KNOCK.wingman);
      return;
    }
    const caught = world.aliens.filter((o) => solidAlien(o) && crossing(o, o.def.radius));
    if (caught.length === 0) return;
    snap(caught[0]!);
    // Lured across by the player: theirs.
    this.strike(field, () => caught.forEach((o) => damageAlien(world, o, { ...HARD_HIT, damage: WIRE.alienDamage, stagger: WIRE.stun, emp: WIRE.emp, fromX: a.x, fromY: a.y, sourceId: world.player.id })));
  }

  private well(world: World, field: HazardField, w: Device, dt: number): void {
    w.angle += dt * 1.2;
    if ((w.left -= dt) <= 0) {
      field.remove(w);
      return;
    }
    const bite = w.rest <= 0;
    if (bite) w.rest = WELL.tick;
    for (const s of world.ships) {
      if (s.status !== 'active') continue;
      const d = pull(w, s, WELL.ship, dt);
      if (d < WELL.radius) {
        // Thrusters cancel a push, so ships also ride a current. It stays below any ship's top speed: there is always a way out.
        const k = (WELL.current * (1 - d / WELL.radius) * dt) / d;
        s.x += (w.x - s.x) * k;
        s.y += (w.y - s.y) * k;
      }
      if (d < WELL.core && bite) this.hurtShip(world, field, s, WELL.shipDamage);
    }
    for (const r of [...field.rocks]) if (!r.comet && pull(w, r, WELL.rock, dt) < WELL.core * 0.7) this.shatter(world, field, r, null, r.vx, r.vy);
    for (const a of world.aliens) {
      if (!solidAlien(a) || boss(a) || pull(w, a, WELL.alien / Math.max(1, a.def.mass), dt) > WELL.core || !bite) continue;
      this.strike(field, () => damageAlien(world, a, { ...HARD_HIT, spin: 0, stagger: 0.1, damage: WELL.alienDamage, fromX: w.x, fromY: w.y, sourceId: null }));
    }
  }

  /** Wakes for whoever touches it last. */
  private turret(world: World, t: Device, dt: number): void {
    const p = world.player;
    if (t.rest > 0) return;
    const touch = (o: { x: number; y: number }, radius: number): boolean => Math.hypot(o.x - t.x, o.y - t.y) < TURRET.claim + radius * 0.5;
    const claim = world.ships.some((s) => s.status === 'active' && touch(s, s.def.radius)) ? 'hero' : world.aliens.some((a) => solidAlien(a) && touch(a, a.def.radius)) ? 'alien' : null;
    if (claim && claim !== t.side) {
      t.side = claim;
      t.left = TURRET.life;
      world.bus.emit('turretWoken', { x: t.x, y: t.y, side: claim });
    }
    if (!t.side) return;
    if ((t.left -= dt) <= 0) {
      t.side = null;
      t.rest = TURRET.rest;
      return;
    }
    const foes: readonly { x: number; y: number }[] = t.side === 'hero' ? world.aliens.filter((a) => solidAlien(a) && a.visibility > 0.35) : world.ships.filter((s) => s.status === 'active');
    let best: number = TURRET.range;
    let foe: { x: number; y: number } | null = null;
    for (const f of foes) {
      const d = Math.hypot(f.x - t.x, f.y - t.y);
      if (d < best) [best, foe] = [d, f];
    }
    if (!foe) return;
    t.angle = Math.atan2(foe.y - t.y, foe.x - t.x);
    // `fuse` is the time to the next shot.
    if ((t.fuse = (t.fuse ?? 0) - dt) > 0) return;
    t.fuse = TURRET.every * (t.side === 'hero' ? 1 : 2);
    const hero = t.side === 'hero';
    world.spawnProjectile({
      team: t.side, ownerId: hero ? p.id : null, kind: hero ? 'seeker' : 'spore', x: t.x + Math.cos(t.angle) * 40, y: t.y + Math.sin(t.angle) * 40,
      vx: Math.cos(t.angle) * TURRET.speed * (hero ? 1 : 0.55), vy: Math.sin(t.angle) * TURRET.speed * (hero ? 1 : 0.55), life: 1.2, radius: 10,
      damage: hero ? TURRET.damage : TURRET.alienDamage, pierceLeft: 0, homing: 0, targetId: null, splash: 0, chain: 0, chainRange: 0, knockback: 80, spin: 1, stagger: 0.1,
    });
  }

  // ---------------------------------------------------------------- damage

  private hurtShip(world: World, field: HazardField, s: Ship, damage: number): void {
    if (field.harm > 0) damageShip(world, s, damage * field.harm);
    else if (s === world.player) world.bus.emit('shipHit', { id: s.id, x: s.x, y: s.y, damage: 0 });
  }

  private strike(field: HazardField, hit: () => void): void {
    const before = field.striking;
    field.striking = true;
    hit();
    field.striking = before;
  }
}

/** Draws something towards a well, harder the closer it is. Returns the distance. */
function pull(w: Device, o: { x: number; y: number; vx: number; vy: number }, strength: number, dt: number): number {
  const dx = w.x - o.x;
  const dy = w.y - o.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  if (d < WELL.radius) {
    const k = strength * (1 - d / WELL.radius) * dt;
    o.vx += (dx / d) * k;
    o.vy += (dy / d) * k;
  }
  return d;
}
