import { describe, expect, it } from 'vitest';
import { keyed } from '../src/core/ease';
import { BOOM_AT, CAUGHT_AT, CHASE_AT, ESCAPE_SECONDS, EscapeFilm, HANDOVER, WOUND } from '../src/story/film/EscapeFilm';
import { LANDING_SECONDS, LandingFilm, TOUCHDOWN_AT, type Approach } from '../src/story/film/LandingFilm';
import { FOCAL, along, axes, horizon, project, type Lens } from '../src/story/film/Lens';

const W = 2400;
const H = 1080;
const down: Lens = { x: 100, y: 50, z: 800, pitch: 0, roll: 0, focal: FOCAL, shiftX: 0, shiftY: 0 };

describe('lens', () => {
  it('shows the battlefield as the game does when it looks straight down', () => {
    const p = project(down, { x: 100 + 40, y: 50 - 30, z: 0 }, W, H);
    const zoom = FOCAL / 800;
    expect(p.x).toBeCloseTo(W / 2 + 40 * zoom);
    expect(p.y).toBeCloseTo(H / 2 - 30 * zoom);
    expect(p.scale).toBeCloseTo(zoom);
  });

  it('puts far ground just below the horizon, and turns with the roll', () => {
    const low: Lens = { ...down, pitch: 1.3 };
    const far = project(low, { x: 100, y: 50 - 1e6, z: 0 }, W, H);
    expect(far.y - horizon(low, H)).toBeGreaterThan(0);
    expect(far.y - horizon(low, H)).toBeLessThan(3);
    const rolled = project({ ...down, roll: Math.PI / 2 }, { x: 100, y: 0, z: 0 }, W, H);
    expect(rolled.x).toBeGreaterThan(W / 2);
    expect(rolled.y).toBeCloseTo(H / 2);
  });

  it('keeps a ship\'s own directions square to each other', () => {
    const { nose, right, top } = axes({ heading: 0.7, climb: -0.4, roll: 1.1 });
    const dot = (a: typeof nose, b: typeof nose): number => a.x * b.x + a.y * b.y + a.z * b.z;
    for (const [a, b] of [[nose, right], [nose, top], [right, top]] as const) expect(dot(a, b)).toBeCloseTo(0);
    for (const v of [nose, right, top]) expect(dot(v, v)).toBeCloseTo(1);
    expect(axes({ heading: -Math.PI / 2, climb: 0, roll: 0 }).right.x).toBeCloseTo(1);
    expect(along({ x: 0, y: 0, z: 0 }, nose, 2).x).toBeCloseTo(nose.x * 2);
  });

  it('eases between keys and holds at the ends', () => {
    expect([keyed(-1, [[0, 2], [2, 4]]), keyed(1, [[0, 2], [2, 4]]), keyed(9, [[0, 2], [2, 4]])]).toEqual([2, 3, 4]);
  });
});

describe('the escape', () => {
  const film = new EscapeFilm();

  it('is the same every time', () => {
    const again = new EscapeFilm();
    for (const t of [3, 12, 14.5, 18, 25]) {
      expect(again.lens(t)).toEqual(film.lens(t));
      expect(again.falcon(t)).toEqual(film.falcon(t));
      expect(again.hunters(t)).toEqual(film.hunters(t));
    }
  });

  it('is one shot: neither the lens nor the ship ever jumps', () => {
    const dt = 1 / 60;
    for (let t = 0; t < ESCAPE_SECONDS - dt; t += dt) {
      const a = film.lens(t);
      const b = film.lens(t + dt);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `lens at ${t}`).toBeLessThan(30);
      expect(Math.abs(a.pitch - b.pitch), `pitch at ${t}`).toBeLessThan(0.03);
      const p = film.falcon(t);
      const q = film.falcon(t + dt);
      if (p && q) {
        expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z), `ship at ${t}`).toBeLessThan(20);
        expect(Math.abs(p.heading - q.heading), `heading at ${t}`).toBeLessThan(0.15);
      }
    }
  });

  it('stays above the hull', () => {
    for (let t = BOOM_AT + 0.6; t < ESCAPE_SECONDS; t += 0.1) expect(film.falcon(t)!.z, `${t}`).toBeGreaterThan(40);
    for (let t = 0; t < ESCAPE_SECONDS; t += 0.1) expect(film.lens(t).z).toBeGreaterThan(150);
  });

  it('keeps the Falcon in the picture from the blast to the end', () => {
    for (let t = BOOM_AT + 0.6; t <= ESCAPE_SECONDS; t += 0.1) {
      const s = project(film.lens(t), film.falcon(t)!, W, H);
      expect(s.depth, `${t}`).toBeGreaterThan(200);
      expect(Math.abs(s.x - W / 2), `x at ${t}`).toBeLessThan(W * 0.35);
      expect(Math.abs(s.y - H / 2), `y at ${t}`).toBeLessThan(H * 0.45);
    }
  });

  it('tumbles, then flies level under the pilot\'s hand', () => {
    const spin = (t: number): number => Math.abs(film.falcon(t + 0.05)!.roll - film.falcon(t)!.roll);
    expect(spin(BOOM_AT + 0.4)).toBeGreaterThan(0.05);
    const p = film.falcon(CHASE_AT + 0.6)!;
    expect(Math.abs(Math.cos(p.roll))).toBeGreaterThan(0.3);
    expect(p.thrust).toBeGreaterThan(0.9);
    expect(CAUGHT_AT).toBeLessThan(CHASE_AT);
  });

  it('ends exactly where the mission begins: straight above, ship in the middle, at the mission\'s zoom and speed', () => {
    const lens = film.lens(ESCAPE_SECONDS);
    const ship = film.falcon(ESCAPE_SECONDS)!;
    const s = project(lens, ship, W, H);
    expect(lens.pitch).toBeCloseTo(0, 2);
    expect(lens.roll).toBeCloseTo(0, 2);
    expect(Math.hypot(s.x - W / 2, s.y - H / 2)).toBeLessThan(2);
    expect(s.scale).toBeCloseTo(HANDOVER.zoom, 1);
    const before = film.falcon(ESCAPE_SECONDS - 0.2)!;
    expect((before.y - ship.y) / 0.2).toBeGreaterThan(HANDOVER.speed * 0.85);
    expect((before.y - ship.y) / 0.2).toBeLessThan(HANDOVER.speed * 1.15);
    expect(Math.sin(ship.heading)).toBeCloseTo(-1, 1);
  });

  it('runs slower than life during the tumble, and can say when a story second was', () => {
    expect(film.story(BOOM_AT)).toBe(0);
    expect(film.story(BOOM_AT + 2.9)).toBeLessThan(1.6);
    for (const s of [0.2, 0.9, 2]) expect(film.story(film.when(s))).toBeCloseTo(s, 1);
  });

  it('ends the hunters\' shots in the hull or far away, and sets nothing off at the wound too early', () => {
    expect(film.bolts.length).toBeGreaterThan(20);
    for (const b of film.bolts) expect(b.until).toBeGreaterThan(b.from);
    expect(Math.min(...film.bursts.map((b) => b.from))).toBeGreaterThan(BOOM_AT - 2);
    expect(film.towers.every((t) => Math.hypot(t.x - WOUND.x, t.y - WOUND.y) > WOUND.size / 2)).toBe(true);
  });
});

describe('the landing', () => {
  const start: Approach = { bearing: 1.1, heading: 0.6, zoom: 0.84, offset: { x: 90, y: -60 } };
  const film = new LandingFilm(start);

  it('takes over the mission\'s picture as it is', () => {
    const lens = film.lens(0);
    const ship = film.ship(0);
    const s = project(lens, ship, W, H);
    expect(lens.pitch).toBeCloseTo(0);
    expect(s.x - W / 2).toBeCloseTo(start.offset.x);
    expect(s.y - H / 2).toBeCloseTo(start.offset.y);
    expect(s.scale).toBeCloseTo(start.zoom);
    // Her nose, and the way to the base, point where they did.
    const nose = project(lens, along(ship, axes(ship).nose, 50), W, H);
    expect(Math.atan2(nose.y - s.y, nose.x - s.x)).toBeCloseTo(start.heading, 1);
    const base = project(lens, { x: ship.x, y: ship.y - 500, z: ship.z }, W, H);
    expect(Math.atan2(base.y - s.y, base.x - s.x)).toBeCloseTo(start.bearing, 1);
  });

  it('never jumps, and keeps her in the picture', () => {
    const dt = 1 / 60;
    for (let t = 0; t < LANDING_SECONDS; t += dt) {
      const a = film.lens(t);
      const b = film.lens(t + dt);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `${t}`).toBeLessThan(20);
      const s = project(a, film.ship(t), W, H);
      expect(Math.abs(s.y - H / 2), `${t}`).toBeLessThan(H * 0.45);
    }
  });

  it('comes in over the open end of the deck and settles on the pad', () => {
    const { bay } = film;
    const pad = bay.y + (0.2145 - 0.5) * bay.h;
    const end = film.ship(LANDING_SECONDS);
    expect(end.y).toBeCloseTo(pad, 0);
    expect(Math.abs(end.x - bay.x)).toBeLessThan(2);
    expect(end.z).toBeLessThan(15);
    expect(film.ship(TOUCHDOWN_AT).y - end.y).toBeLessThan(2);
    for (let t = 0; t < TOUCHDOWN_AT; t += 0.2) expect(Math.abs(film.ship(t).x)).toBeLessThan(bay.lampX * 0.5);
  });

  it('keeps other traffic off the pad and away from the lens over it', () => {
    for (let t = 11; t < LANDING_SECONDS; t += 0.2) {
      const ship = film.ship(t);
      for (const c of film.craft(t)) if (c.kind !== 3 && c.kind !== 2) expect(Math.hypot(c.x - ship.x, c.y - ship.y), `${c.kind} at ${t}`).toBeGreaterThan(c.size * 0.5 + 100);
    }
  });
});
