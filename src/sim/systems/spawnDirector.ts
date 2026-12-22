/**
 * Warp-portal placement and the portal spawner.
 *
 * Rules (docs/modules/SPAWNING.md):
 * - Aliens only ever arrive through warp portals placed OUTSIDE the visible
 *   view, at most PORTAL_GROUP_MAX per portal. Nothing pops in mid-screen.
 * - While warping in, aliens can't be hurt and don't act, so camping a portal
 *   gains nothing.
 */
import type { AlienDef } from '../../config/aliens';
import {
  ALIEN_LEASH, PORTAL_GROUP_MAX, PORTAL_MAX_OFFSCREEN, PORTAL_MIN_OFFSCREEN, WARP_IN_SECONDS,
} from '../../config/arena';
import { MAX_ALIVE } from '../../config/levels';
import type { Rng } from '../../core/rng';
import type { ViewRect } from '../types';
import type { World } from '../World';

/** Seconds between consecutive portals of one wave opening. */
const PORTAL_STAGGER = 0.45;

/**
 * Picks a portal location outside `view` but inside the alien leash.
 * Exported for tests.
 */
export function pickPortalPoint(view: ViewRect, rng: Rng): { x: number; y: number } {
  const cx = view.x + view.width / 2;
  const cy = view.y + view.height / 2;
  const halfW = view.width / 2;
  const halfH = view.height / 2;
  const toEdge = (angle: number) => {
    const c = Math.abs(Math.cos(angle));
    const s = Math.abs(Math.sin(angle));
    return Math.min(c > 1e-6 ? halfW / c : Infinity, s > 1e-6 ? halfH / s : Infinity);
  };

  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    const d = toEdge(angle) + rng.range(PORTAL_MIN_OFFSCREEN, PORTAL_MAX_OFFSCREEN);
    const x = cx + Math.cos(angle) * d;
    const y = cy + Math.sin(angle) * d;
    if (Math.hypot(x, y) < ALIEN_LEASH - 100) return { x, y };
  }

  // Player is at the edge of comms range: open the portal on the station side.
  const angle = Math.atan2(-cy, -cx);
  const d = toEdge(angle) + PORTAL_MIN_OFFSCREEN;
  return { x: cx + Math.cos(angle) * d, y: cy + Math.sin(angle) * d };
}

interface PendingPortal {
  delay: number;
  group: AlienDef[];
  waveId: number;
}

/** Queues groups of aliens and opens portals for them over time. */
export class PortalSpawner {
  private pending: PendingPortal[] = [];

  get busy(): boolean {
    return this.pending.length > 0;
  }

  /** Queue a roster; it arrives in groups through staggered portals. */
  enqueue(defs: AlienDef[], waveId: number): void {
    let delay = 0;
    for (let i = 0; i < defs.length; i += PORTAL_GROUP_MAX) {
      this.pending.push({ delay, group: defs.slice(i, i + PORTAL_GROUP_MAX), waveId });
      delay += PORTAL_STAGGER;
    }
  }

  clear(): void {
    this.pending = [];
  }

  update(world: World, dt: number, view: ViewRect): void {
    for (const p of world.portals) p.age += dt;
    // Respect the on-screen cap: wait while too many aliens are alive.
    const alive = world.aliens.filter((a) => a.alive).length;
    for (const p of this.pending) p.delay -= dt;
    const ready = this.pending.filter((p) => p.delay <= 0);
    if (ready.length === 0 || alive >= MAX_ALIVE) return;
    const next = ready[0]!;
    this.pending = this.pending.filter((p) => p !== next);
    this.open(world, next, view);
  }

  private open(world: World, { group, waveId }: PendingPortal, view: ViewRect): void {
    const at = pickPortalPoint(view, world.rng);
    const portal = { id: world.newId(), x: at.x, y: at.y, age: 0, duration: WARP_IN_SECONDS + 0.6 };
    world.portals.push(portal);
    world.bus.emit('portalOpened', { id: portal.id, x: at.x, y: at.y });

    const faceIn = Math.atan2(world.player.y - at.y, world.player.x - at.x);
    group.forEach((def, i) => {
      const ring = i === 0 ? 0 : 46 + def.radius;
      const a = (i / group.length) * Math.PI * 2;
      world.spawnAlien(def, at.x + Math.cos(a) * ring, at.y + Math.sin(a) * ring, { waveId, warping: true, angle: faceIn });
    });
  }
}
