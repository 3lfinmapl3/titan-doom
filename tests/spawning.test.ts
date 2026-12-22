import { describe, expect, it } from 'vitest';
import { ALIEN_LEASH } from '../src/config/arena';
import { Rng } from '../src/core/rng';
import { pickPortalPoint } from '../src/sim/systems/spawnDirector';
import type { ViewRect } from '../src/sim/types';
import { makeWorld, viewAround } from './helpers';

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
      const p = pickPortalPoint({ x: -1100, y: -540, width: 2200, height: 1080 }, rng);
      expect(Math.hypot(p.x, p.y)).toBeLessThan(ALIEN_LEASH);
    }
  });
});

describe('a running level', () => {
  it('wave aliens first appear off-screen and warping, and the level progresses', () => {
    const world = makeWorld({ seed: 3, squad: ['hammer', 'viper'] });
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 240 && world.level.phase !== 'complete' && world.outcome === 'running'; i++) {
      const t = i / 60;
      if (world.level.phase === 'break') world.advance();
      world.step({ dt: 1 / 60, intent: { moveX: Math.cos(t * 0.4) * 0.3, moveY: Math.sin(t * 0.4) * 0.3, fire: true }, view: viewAround(world) });
      for (const a of world.aliens) {
        if (seen.has(a.id) || a.waveId === null) continue;
        seen.add(a.id);
        expect(a.phase).toBe('warping');
        expect(inside(viewAround(world), a.x, a.y)).toBe(false);
      }
    }
    expect(seen.size).toBeGreaterThan(5);
    expect(world.wave.number).toBeGreaterThan(1);
  });
});
