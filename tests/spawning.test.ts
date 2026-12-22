import { describe, expect, it } from 'vitest';
import { ALIEN_LEASH } from '../src/config/arena';
import { Rng } from '../src/core/rng';
import { pickPortalPoint } from '../src/sim/systems/spawnDirector';
import type { ViewRect } from '../src/sim/types';
import { World } from '../src/sim/World';

const inside = (v: ViewRect, x: number, y: number) => x >= v.x && x <= v.x + v.width && y >= v.y && y <= v.y + v.height;

describe('portal placement', () => {
  it('never opens a portal inside the visible view', () => {
    const rng = new Rng(42);
    for (let i = 0; i < 5000; i++) {
      const cx = rng.range(-2400, 2400);
      const cy = rng.range(-2400, 2400);
      const view = { x: cx - 1200, y: cy - 540, width: rng.range(1920, 2600), height: 1080 };
      const p = pickPortalPoint(view, rng);
      expect(inside(view, p.x, p.y)).toBe(false);
    }
  });

  it('keeps portals inside the leash when the player is near the middle', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 2000; i++) {
      const view = { x: -1100, y: -540, width: 2200, height: 1080 };
      const p = pickPortalPoint(view, rng);
      expect(Math.hypot(p.x, p.y)).toBeLessThan(ALIEN_LEASH);
    }
  });
});

describe('wave spawning in a running world', () => {
  it('every wave alien first appears off-screen, warping in', () => {
    const world = new World({ shipId: 'falcon', seed: 3 });
    const view = { x: -1100, y: -540, width: 2200, height: 1080 };
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 90; i++) {
      // Fly a slow circle while firing so waves keep coming.
      const t = i / 60;
      world.step({ dt: 1 / 60, intent: { moveX: Math.cos(t * 0.4) * 0.3, moveY: Math.sin(t * 0.4) * 0.3, fire: true }, view: { ...view, x: world.player.x - 1100, y: world.player.y - 540 } });
      for (const a of world.aliens) {
        if (seen.has(a.id) || a.waveId === null) continue;
        seen.add(a.id);
        expect(a.phase).toBe('warping');
        const v = { ...view, x: world.player.x - 1100, y: world.player.y - 540 };
        expect(inside(v, a.x, a.y)).toBe(false);
      }
      if (world.outcome !== 'running') break;
    }
    expect(seen.size).toBeGreaterThan(5);
  });
});
