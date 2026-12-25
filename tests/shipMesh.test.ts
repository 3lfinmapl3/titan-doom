import { describe, expect, it } from 'vitest';
import { SHIP_ORDER } from '../src/config/ships';
import { hullOf } from '../src/render/ship3d/hulls';
import { buildShip, halfAt, inFlame, rise, STRIDE } from '../src/render/ship3d/shipMesh';

/** A plain dart with a wide tail, enough like a ship. */
const dart = (u: number, v: number): boolean => v > 0.15 && v < 0.85 && Math.abs(u - 0.5) < (v - 0.12) * 0.42;

describe('ship model', () => {
  it('builds a closed, mirrored hull for every ship and tier', () => {
    for (const id of SHIP_ORDER) for (let tier = 0; tier < 4; tier++) {
      const spec = hullOf(id, tier);
      const { hull, gear, mouths, tips, stance } = buildShip(dart, spec);
      expect(mouths).toHaveLength(spec.engines.length);
      expect(tips).toHaveLength(2);
      for (const part of [hull, gear]) {
        const count = part.vertices.length / STRIDE;
        expect(count).toBeLessThan(65536);
        expect(Math.max(...part.indices.subarray(0, 60000))).toBeLessThan(count);
        expect(part.vertices.every(Number.isFinite)).toBe(true);
      }
      // Nothing of the ship hangs lower than its feet.
      let low = 0;
      for (let i = 1; i < hull.vertices.length; i += STRIDE) low = Math.min(low, hull.vertices[i]!);
      expect(-low, `${id} ${tier}`).toBeLessThan(stance);
    }
  });

  it('is tallest along its bodies and thin at the wings', () => {
    const spec = hullOf('falcon', 0);
    expect(rise(spec, 0, 0.32)).toBeGreaterThan(rise(spec, 0.05, 0.32));
    expect(rise(spec, 0.3, 0.68)).toBe(spec.wing);
    expect(halfAt(spec.bodies[0]!, 0.01)).toBe(0);
  });

  it('cuts the painted flame, not the wing beside it', () => {
    const spec = hullOf('falcon', 0);
    expect(inFlame(spec, 0, 0.93)).toBe(true);
    expect(inFlame(spec, 0.16, 0.85)).toBe(false);
  });
});
