/** Smooth random hills: value noise on a repeating lattice, 0..1. */
import { Rng } from './rng';

export function hills(seed: number): (x: number, y: number) => number {
  const rng = new Rng(seed);
  const n = 32;
  const v = Array.from({ length: n * n }, () => rng.next());
  const at = (x: number, y: number): number => v[(((y % n) + n) % n) * n + (((x % n) + n) % n)]!;
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = ease(x - xi);
    const w = ease(y - yi);
    const top = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u;
    const low = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u;
    return top * (1 - w) + low * w;
  };
}
