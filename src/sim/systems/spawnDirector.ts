/**
 * Spawn Director: wave pacing and warp-portal placement.
 *
 * Rules (see docs/modules/SPAWNING.md):
 * - Aliens only ever arrive through warp portals placed OUTSIDE the visible
 *   view, at most PORTAL_GROUP_MAX per portal. Nothing pops in mid-screen.
 * - While warping in, aliens can't be hurt and don't act, so camping a portal
 *   gains nothing.
 * - The next wave starts once NEXT_WAVE_AT_KILLED of the current wave is dead,
 *   so there's no dead time between waves.
 */
import { ALIENS, type AlienId } from '../../config/aliens';
import {
  ALIEN_LEASH,
  NEXT_WAVE_AT_KILLED,
  PORTAL_GROUP_MAX,
  PORTAL_MAX_OFFSCREEN,
  PORTAL_MIN_OFFSCREEN,
  WARP_IN_SECONDS,
  WAVE_GAP_SECONDS,
} from '../../config/arena';
import type { Rng } from '../../core/rng';
import type { ViewRect } from '../types';
import { buildWave } from '../waves';
import type { StepContext, System, World } from '../World';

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

  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = rng.range(0, Math.PI * 2);
    const c = Math.abs(Math.cos(angle));
    const s = Math.abs(Math.sin(angle));
    // Distance from view centre to the view edge along this angle.
    const toEdge = Math.min(c > 1e-6 ? halfW / c : Infinity, s > 1e-6 ? halfH / s : Infinity);
    const d = toEdge + rng.range(PORTAL_MIN_OFFSCREEN, PORTAL_MAX_OFFSCREEN);
    const x = cx + Math.cos(angle) * d;
    const y = cy + Math.sin(angle) * d;
    if (Math.hypot(x, y) < ALIEN_LEASH - 100) return { x, y };
  }

  // Player is at the edge of comms range: open the portal on the station side.
  const angle = Math.atan2(-cy, -cx);
  const c = Math.abs(Math.cos(angle));
  const s = Math.abs(Math.sin(angle));
  const toEdge = Math.min(c > 1e-6 ? halfW / c : Infinity, s > 1e-6 ? halfH / s : Infinity);
  const d = toEdge + PORTAL_MIN_OFFSCREEN;
  return { x: cx + Math.cos(angle) * d, y: cy + Math.sin(angle) * d };
}

interface PendingPortal {
  delay: number;
  group: AlienId[];
}

export class SpawnDirector implements System {
  private pending: PendingPortal[] = [];

  update(world: World, { dt, view }: StepContext): void {
    this.tickPortals(world, dt);
    this.openPendingPortals(world, dt, view);
    this.pace(world, dt);
  }

  private clearAnnounced = true;

  private pace(world: World, dt: number): void {
    const w = world.wave;

    // Countdown to the next wave (first wave, or after the 75% mark).
    if (w.gapTimer >= 0) {
      w.gapTimer -= dt;
      if (w.gapTimer < 0) this.startWave(world);
      return;
    }

    // 75% rule: queue the next wave before this one is finished.
    if (!w.advanced && w.total > 0 && w.killed / w.total >= NEXT_WAVE_AT_KILLED) {
      w.advanced = true;
      w.gapTimer = WAVE_GAP_SECONDS;
    }

    if (!this.clearAnnounced && this.pending.length === 0 && world.aliens.every((a) => !a.alive)) {
      this.clearAnnounced = true;
      world.bus.emit('waveCleared', { wave: w.number });
      world.bus.emit('comm', { text: `WAVE ${w.number} CLEARED`, priority: 'info' });
    }
  }

  private startWave(world: World): void {
    const w = world.wave;
    this.clearAnnounced = false;
    w.advanced = false;
    w.number += 1;
    w.killed = 0;
    w.gapTimer = -1;

    const roster = buildWave(w.number, world.rng);
    w.total = roster.length;

    // Group by type so portals bring in coherent packs.
    roster.sort((a, b) => a.localeCompare(b));
    let delay = 0;
    for (let i = 0; i < roster.length; i += PORTAL_GROUP_MAX) {
      this.pending.push({ delay, group: roster.slice(i, i + PORTAL_GROUP_MAX) });
      delay += PORTAL_STAGGER;
    }

    world.bus.emit('waveStarted', { wave: w.number, count: roster.length });
    world.bus.emit('comm', { text: `INCOMING: ${roster.length} HOSTILES, WAVE ${w.number}`, priority: 'alert' });
  }

  private openPendingPortals(world: World, dt: number, view: ViewRect): void {
    for (const p of this.pending) p.delay -= dt;
    const ready = this.pending.filter((p) => p.delay <= 0);
    if (ready.length === 0) return;
    this.pending = this.pending.filter((p) => p.delay > 0);

    for (const { group } of ready) {
      const at = pickPortalPoint(view, world.rng);
      const portal = { id: world.newId(), x: at.x, y: at.y, age: 0, duration: WARP_IN_SECONDS + 0.6 };
      world.portals.push(portal);
      world.bus.emit('portalOpened', { id: portal.id, x: at.x, y: at.y });

      const faceIn = Math.atan2(world.player.y - at.y, world.player.x - at.x);
      group.forEach((id, i) => {
        const ring = i === 0 ? 0 : 46;
        const a = (i / group.length) * Math.PI * 2;
        world.spawnAlien(ALIENS[id], at.x + Math.cos(a) * ring, at.y + Math.sin(a) * ring, {
          waveId: world.wave.number,
          warping: true,
          angle: faceIn,
        });
      });
    }
  }

  private tickPortals(world: World, dt: number): void {
    for (const p of world.portals) p.age += dt;
  }
}
