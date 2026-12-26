import { describe, expect, it } from 'vitest';
import { matrix, TiltView } from '../src/core/tilt';
import { parseTilt } from '../src/platform/tilt';

/** Turns the phone step by step from one position to another. */
function move(from: [number, number, number], to: [number, number, number], screen: number): TiltView {
  const view = new TiltView();
  for (let i = 0; i <= 20; i++) {
    const [alpha, beta, gamma] = from.map((a, k) => a + ((to[k]! - a) * i) / 20) as [number, number, number];
    view.turn(matrix({ alpha, beta, gamma }), screen);
  }
  return view;
}

describe('tilt view', () => {
  it('starts straight ahead however the phone is held', () => {
    const view = new TiltView();
    view.turn(matrix({ alpha: 200, beta: 5, gamma: -70 }), 90);
    expect([view.x, view.y]).toEqual([0, 0]);
  });

  it('looks up and down with a landscape phone, whichever way round it is', () => {
    // Landscape, lying back at 45 degrees; gamma carries the pitch.
    const up = move([0, 0, -45], [0, 0, -55], 90);
    const down = move([0, 0, -45], [0, 0, -35], 90);
    expect(up.y).toBeLessThan(-0.3);
    expect(down.y).toBeGreaterThan(0.3);
    expect(Math.abs(up.x)).toBeLessThan(0.05);
    expect(move([0, 0, 45], [0, 0, 55], 270).y).toBeLessThan(-0.3);
  });

  it('looks to the side when the phone is turned, and to the other side the other way', () => {
    // Held upright in landscape: turning on the spot changes alpha only.
    const right = move([90, 0, -80], [80, 0, -80], 90);
    const left = move([90, 0, -80], [100, 0, -80], 90);
    expect(right.x).toBeGreaterThan(0.3);
    expect(left.x).toBeCloseTo(-right.x, 1);
  });

  it('ignores jumps, stays in range and drifts back', () => {
    expect(Math.abs(move([0, 0, -45], [0, 0, -85], 90).y)).toBeLessThanOrEqual(1);
    const view = move([0, 0, -45], [0, 0, -55], 90);
    const was = view.y;
    view.turn(matrix({ alpha: 180, beta: 60, gamma: 30 }), 90);
    expect(view.y).toBe(was);
    for (let i = 0; i < 60 * 30; i++) view.update(1 / 60);
    expect(Math.abs(view.y)).toBeLessThan(0.02);
  });

  it('starts afresh after a break, without a jump', () => {
    const view = new TiltView();
    view.turn(matrix({ alpha: 0, beta: 0, gamma: -45 }), 90);
    view.restart();
    view.turn(matrix({ alpha: 0, beta: 0, gamma: -60 }), 90);
    expect(view.y).toBe(0);
  });

  it('reads the Android app\'s answer, and nothing else', () => {
    expect(parseTilt('90,1,0,0,0,1,0,0,0,1')).toEqual({ angle: 90, turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] });
    for (const bad of ['', '90', '90,1,0,0,0,1,0,0,0,NaN']) expect(parseTilt(bad)).toBeNull();
  });
});
