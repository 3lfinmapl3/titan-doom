import { describe, expect, it } from 'vitest';
import { SHIPS } from '../src/config/ships';
import { shipDefFor } from '../src/meta/fleet';
import { createShip } from '../src/sim/factory';
import { drift, fly } from '../src/sim/systems/flight';

const DT = 1 / 60;

/** Full speed to the right, then `after` for up to 5 s. Returns how far the ship still slid to the right. */
function slide(tier: number, afterX: number, afterY: number): number {
  const s = createShip(1, shipDefFor({ type: 'falcon', tier, name: 'F' }), 0, 0);
  for (let i = 0; i < 180; i++) fly(s, 1, 0, DT);
  expect(s.vx).toBeCloseTo(s.def.speed, 0);
  const from = s.x;
  let far = 0;
  for (let i = 0; i < 300; i++) {
    fly(s, afterX, afterY, DT);
    far = Math.max(far, s.x - from);
  }
  return far;
}

describe('thrusters and drift', () => {
  it('slides on after stopping or turning, less with every thruster level', () => {
    for (const [x, y] of [[0, 0], [0, 1], [-1, 0]] as const) {
      const d = [0, 1, 2, 3].map((tier) => slide(tier, x, y));
      expect(d[0]).toBeGreaterThan(100);
      expect(d[0]).toBeLessThan(170); // beginners got stuck when it was more
      expect(d[3]).toBeLessThan(d[0]! / 2.5);
      for (let i = 1; i < 4; i++) expect(d[i]).toBeLessThan(d[i - 1]!);
    }
  });

  it('reports drift while sliding, none while flying straight', () => {
    const s = createShip(1, SHIPS.falcon, 0, 0);
    for (let i = 0; i < 120; i++) fly(s, 1, 0, DT);
    expect(drift(s)).toBeLessThan(0.05);
    fly(s, 0, 1, DT);
    expect(drift(s)).toBeGreaterThan(0.7);
  });

  it('upgrades raise top speed', () => {
    const speed = [0, 1, 2, 3].map((tier) => shipDefFor({ type: 'hammer', tier, name: 'H' }).speed);
    expect(speed[3]).toBeGreaterThan(speed[0]! * 1.15);
  });
});
