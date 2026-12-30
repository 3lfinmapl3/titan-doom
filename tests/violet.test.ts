import { describe, expect, it } from 'vitest';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { LINE_MAX } from '../src/story/cast';
import type { Line } from '../src/story/Dialogue';
import * as film from '../src/story/film/SeatFilm';
import { mob } from '../src/story/squadrons';
import type { StoryMoment } from '../src/story/StoryMission';
import { CABLE, Tow } from '../src/story/Tow';
import { Trail } from '../src/story/Trail';
import { PART, Violet } from '../src/story/Violet';
import type { Again } from '../src/story/WaveMission';
import { rows } from '../src/ui/scratch';
import { makeWorld, viewAround } from './helpers';

const DT = 1 / 60;
type Pilot = (m: Violet, w: World, t: number) => ControlIntent;

interface Flight {
  world: World;
  mission: Violet;
  lines: Line[];
  moments: StoryMoment[];
  seconds: number;
  done: boolean;
  /** Barrow's hull never got below this share. */
  lowest: number;
}

function fly(seed: number, pilot: Pilot, again: Again | null = null, limit = 1100): Flight {
  const world = new World({
    leadShip: 'falcon', squad: ['hammer'], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
  });
  const mission = new Violet(world, 'NOVA', again);
  const f: Flight = { world, mission, lines: [], moments: [], seconds: 0, done: false, lowest: 1 };
  mission.onMoment = (m) => f.moments.push(m);
  world.bus.on('levelComplete', () => (f.done = true));
  const hammer = world.ships.find((s) => s !== world.player)!;
  for (; f.seconds < limit && !f.done && !mission.failed; f.seconds += DT) {
    mission.update(DT);
    const now = mission.dialogue.current;
    if (now && f.lines[f.lines.length - 1] !== now) f.lines.push(now);
    const dt = DT * (mission.slowTo ?? 1);
    world.step({ dt, intent: mission.steer(pilot(mission, world, f.seconds)), view: viewAround(world) });
    mission.step(dt);
    f.lowest = Math.min(f.lowest, hammer.hull / hammer.maxHull);
  }
  return f;
}

/** Behind the nearest pod, so that it lies on the way of what is after the player. */
const bait = (m: Violet, w: World): { x: number; y: number } | null => {
  const big = w.aliens.find((a) => a.alive && a.def.behaviour === 'crusher' && a.def.damage > 0);
  if (!big || !m.mark || !m.controls.fire) return null;
  const d = Math.max(1, Math.hypot(m.mark.x - big.x, m.mark.y - big.y));
  return { x: m.mark.x + ((m.mark.x - big.x) / d) * 230, y: m.mark.y + ((m.mark.y - big.y) / d) * 230 };
};
/** Flies to whatever is pointed out, otherwise in circles, and shoots. */
const willing = (): Pilot => (m, w, t) => {
  const p = w.player;
  const to = bait(m, w) ?? m.mark ?? m.signal ?? (m.gps ? m.home : null);
  // No shots near the fuel it is feeding.
  const fire = Math.sin(t * 2) > -0.3 && !bait(m, w);
  if (!to) return { moveX: Math.sin(t * 0.5) * 0.7, moveY: Math.cos(t * 0.5) * 0.7, fire };
  const d = Math.max(1, Math.hypot(to.x - p.x, to.y - p.y));
  return { moveX: (to.x - p.x) / d, moveY: (to.y - p.y) / d, fire };
};
const asleep: Pilot = () => ({ moveX: 0, moveY: 0, fire: false });

describe('Violet', () => {
  // With help, so that these are about the story and not about luck.
  const easy = (part?: number): Again => ({ form: { toughness: 0.2, limit: 0.4 }, ease: 2, part });
  const first = [fly(3, willing()), fly(7, willing())];
  const again = fly(3, willing(), easy());
  const later = [PART.machines, PART.big].map((part) => fly(7, willing(), easy(part)));

  it('can be won, tells everything in order, and takes about twelve minutes', () => {
    const won = first.filter((f) => f.done);
    expect(won.length).toBeGreaterThan(0);
    for (const f of won) {
      const said = f.lines.map((l) => l.text);
      const order = ['So, which way, boss?', 'TWO ARM BETTER.', 'PRETTY LIGHT. MINE.', 'MAKER?', 'THAT is not eleven!', '...Do it again!', '...BIG ONE FULL.', 'Somebody opened it.', "We're not leaving her here.", "I didn't."];
      const at = order.map((l) => said.indexOf(l));
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(at[0]).toBeGreaterThanOrEqual(0);
      expect(f.moments.filter((m) => !['taut', 'smash', 'stall', 'restart'].includes(m))).toEqual(
        expect.arrayContaining(['runway', 'takeoff', 'box', 'won', 'hook', 'huge', 'spit', 'greet']));
      expect(f.seconds / 60).toBeGreaterThan(9);
      expect(f.seconds / 60).toBeLessThan(15);
      for (const l of said) expect(l.length, l).toBeLessThanOrEqual(LINE_MAX);
    }
  });

  it('leads the player one way only, and hands over the stick once the hauler has said everything', () => {
    const { mission, world } = first[0]!;
    expect(mission.home.y).toBeGreaterThan(world.player.y - 2000);
    const f = fly(5, willing(), null, 30);
    expect(f.mission.controls.stick).toBe(false);
    expect(f.mission.mark).toBeNull();
    const ways = new Set<number>();
    fly(5, (m, w, t) => {
      if (m.mark && m.controls.stick && !m.stage.haulers.some((h) => h.broken)) ways.add(Math.round(Math.atan2(m.mark.y - w.player.y, m.mark.x - w.player.x) * 10));
      return willing()(m, w, t);
    }, null, 95);
    expect([...ways]).toEqual([-16]);
  });

  it('keeps both ships away from the Wreckers until the light blinks', () => {
    const off: number[] = [];
    fly(5, (m, w, t) => {
      const h = m.stage.haulers.find((o) => o.broken);
      if (h && m.dialogue.current?.box) off.push(...w.ships.map((s) => Math.hypot(s.x - h.x, s.y - h.y)));
      return { ...willing()(m, w, t), moveY: 1 };
    }, null, 170);
    expect(off.length).toBeGreaterThan(100);
    expect(Math.min(...off)).toBeGreaterThan(330);
    expect(Math.max(...off)).toBeLessThan(640);
  });

  it('lets nobody appear in the picture out of thin air', () => {
    const near: number[] = [];
    const known = new Set<number>();
    fly(7, (m, w, t) => {
      for (const a of w.aliens) {
        if (known.has(a.id)) continue;
        known.add(a.id);
        near.push(Math.hypot(a.x - w.player.x, a.y - w.player.y));
      }
      return willing()(m, w, t);
    }, null, 420);
    expect(near.length).toBeGreaterThan(60);
    expect(Math.min(...near)).toBeGreaterThan(780);
  });

  it('brings the front of her home behind the Hammer, and lets the ships fly on at the end', () => {
    for (const f of later) {
      expect(f.done).toBe(true);
      expect(f.mission.stage.nose!.hooked).toBe(true);
      const off = f.mission.home.distance;
      for (let t = 0; t < 2; t += DT) f.world.step({ dt: DT, intent: f.mission.steer({ moveX: 0, moveY: 0, fire: false }), view: viewAround(f.world) });
      expect(f.mission.home.distance).toBeLessThan(off - 500);
    }
  });

  it('never loses Barrow', () => {
    for (const f of [...first, again]) {
      expect(f.lowest).toBeGreaterThan(0.05);
      expect(f.world.ships).toHaveLength(2);
    }
  });

  it('is lost at 15% hull, and begins again with the last part that was reached', () => {
    const lost = fly(3, (m, w, t) => (m.orders || m.controls.fire ? asleep(m, w, t) : willing()(m, w, t)));
    expect([lost.done, lost.mission.failed]).toEqual([false, true]);
    expect(lost.lines.at(-1)!.text).toBe("That's enough! Get behind me, Cadet. We're going home.");
    expect(again.done).toBe(true);
    const said = again.lines.map((l) => l.text);
    expect(said).toContain('MAKER?');
    expect(said).not.toContain('TWO ARM BETTER.');
    const [machines, big] = later.map((f) => f.lines.map((l) => l.text));
    expect(machines).not.toContain('MAKER?');
    expect(machines).toContain('...Do it again!');
    expect(big).not.toContain('...Do it again!');
    expect(big).toContain('...BIG ONE FULL.');
    expect(later[1]!.seconds).toBeLessThan(later[0]!.seconds);
    expect(later[1]!.mission.part).toBe(PART.big);
  });

  it('gets by without a player, however long it takes', () => {
    const f = fly(5, asleep, null, 200);
    expect(f.lines.map((l) => l.text)).toContain('TWO ARM BETTER.');
  });
});

describe('the tail on the cable', () => {
  const towing = (): { w: World; tow: Tow } => {
    const w = makeWorld();
    const tow = new Tow(w, w.player.x + 100, w.player.y);
    return { w, tow };
  };

  it('hooks on only once the cable is there', () => {
    const { tow } = towing();
    tow.step(DT);
    expect(tow.hooked).toBe(false);
    tow.ready = true;
    tow.step(DT);
    expect(tow.hooked).toBe(true);
  });

  it('follows, never further away than the cable is long, and swings on', () => {
    const { w, tow } = towing();
    tow.ready = true;
    for (let t = 0; t < 4; t += DT) {
      w.player.vx = t < 2 ? 420 : 0;
      w.player.vy = t < 2 ? 0 : 420;
      w.player.x += w.player.vx * DT;
      w.player.y += w.player.vy * DT;
      tow.step(DT);
      expect(Math.hypot(tow.x - w.player.x, tow.y - w.player.y)).toBeLessThanOrEqual(CABLE + 0.001);
    }
    expect(Math.hypot(tow.vx, tow.vy)).toBeGreaterThan(150);
  });

  it('smashes what it hits hard, and only nudges when it is slow', () => {
    const { w, tow } = towing();
    tow.ready = true;
    tow.step(DT);
    const [def] = mob(0, 1, 0, w.rng);
    const hit = (speed: number): number => {
      const a = w.spawnAlien(def!, tow.x + 20, tow.y, { waveId: null, warping: false });
      a.phase = 'active';
      tow.vx = speed;
      const before = tow.hits;
      tow.step(DT);
      return tow.hits - before;
    };
    expect(hit(40)).toBe(0);
    w.aliens.length = 0;
    expect(hit(600)).toBe(1);
    expect(w.aliens[0]!.hull).toBeLessThan(def!.hull);
  });
});

describe('orders for a wingman', () => {
  const after = (order: 'with' | 'on'): number => {
    const w = new World({
      leadShip: 'falcon', squad: ['hammer'], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 4, scripted: true,
    });
    const h = w.ships.find((s) => s !== w.player)!;
    Object.assign(h, { status: 'active', alive: true, x: w.player.x + 150, y: w.player.y, order });
    const [def] = mob(0, 1, 0, w.rng);
    const a = w.spawnAlien({ ...def!, hull: 1e6, speed: 0 }, w.player.x + 1000, w.player.y, { waveId: null, warping: false });
    let nearest = Infinity;
    for (let t = 0; t < 5; t += DT) {
      Object.assign(a, { x: w.player.x + 1000, y: w.player.y, vx: 0, vy: 0, attackTimer: 9 });
      w.step({ dt: DT, intent: { moveX: 0, moveY: 0, fire: false }, view: viewAround(w) });
      nearest = Math.min(nearest, Math.hypot(h.x - a.x, h.y - a.y));
    }
    return nearest;
  };

  it('WITH ME keeps her close, ON THEM sends her in', () => {
    expect(after('with')).toBeGreaterThan(after('on') + 200);
  });
});

describe('the trail', () => {
  it('always leads the same way, however the player flies', () => {
    const w = makeWorld();
    const trail = new Trail(w, -Math.PI / 2);
    for (let t = 0; t < 12; t += DT) {
      w.player.x += Math.sin(t) * 400 * DT;
      w.player.y += Math.cos(t * 0.7) * 400 * DT;
      trail.step();
      expect(Math.atan2(trail.at.y - w.player.y, trail.at.x - w.player.x)).toBeCloseTo(-Math.PI / 2);
      const end = trail.end();
      expect(Math.hypot(end.x - w.player.x, end.y - w.player.y)).toBeGreaterThan(900);
    }
  });
});

describe('the scene behind the visor', () => {
  it('lets the lamp blink three times while the ship crosses, and never again', () => {
    let blinks = 0;
    let lit = false;
    for (let t = 0; t < film.SEAT_SECONDS; t += DT) {
      if (film.lamp(t) > 0.5 && !lit) {
        blinks++;
        expect(film.look(t).at).toBe('space');
        expect(Math.abs(film.wreck(t).x + 0.16 - 0.5)).toBeLessThan(0.5);
      }
      lit = film.lamp(t) > 0.5;
    }
    expect(blinks).toBe(3);
  });

  it('crosses from right to left without a jump, looks twice, and ends in the dark', () => {
    expect(film.wreck(0).x).toBeGreaterThan(1.3);
    expect(film.wreck(film.SEAT_SECONDS).x).toBeLessThan(-0.5);
    for (let t = 0; t < film.SEAT_SECONDS; t += DT) expect(film.wreck(t + DT).x).toBeLessThanOrEqual(film.wreck(t).x);
    expect([film.look(film.SEAT_AT + 0.5).at, film.look(film.BUCKLE_AT + 0.5).at, film.look(film.LET_GO_AT + 0.5).at]).toEqual(['seat', 'buckle', 'space']);
    expect([film.dark(0), film.dark(5), film.dark(film.SEAT_SECONDS)]).toEqual([1, 0, 1]);
  });
});

describe("Barrow's translator", () => {
  it('breaks between words and gives every letter a place', () => {
    const text = 'IT DRIFTED. WE FOUND. FINDERS KEEPERS.';
    const at = rows(text);
    expect(at).toHaveLength(text.length);
    for (let i = 1; i < text.length; i++) if (at[i]!.row !== at[i - 1]!.row) expect(text[i - 1]).toBe(' ');
    expect(Math.max(...at.map((p) => p.column))).toBeLessThanOrEqual(24);
  });
});
