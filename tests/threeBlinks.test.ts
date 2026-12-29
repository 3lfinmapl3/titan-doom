import { describe, expect, it } from 'vitest';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { Bill } from '../src/story/Bill';
import { BLINK_PERIOD, blinking, threeBlinks } from '../src/story/blinks';
import { LINE_MAX } from '../src/story/cast';
import { defeats } from '../src/story/defeats';
import type { Line } from '../src/story/Dialogue';
import { HangarBill, HangarVisit, type HangarScript, type Place, type Spot } from '../src/story/HangarVisit';
import type { StoryMoment } from '../src/story/StoryMission';
import { ThreeBlinks, type Again } from '../src/story/ThreeBlinks';
import { viewAround } from './helpers';

const DT = 1 / 60;
type Pilot = (m: ThreeBlinks, w: World, t: number) => ControlIntent;

interface Flight {
  world: World;
  mission: ThreeBlinks;
  lines: Line[];
  scores: (string | null)[];
  moments: StoryMoment[];
  /** Real seconds, and those of them in the simulation. */
  seconds: number;
  fought: number;
  done: boolean;
  lightDistance: number;
}

function fly(seed: number, pilot: Pilot, again: Again | null = null, limit = 1500): Flight {
  const world = new World({
    leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
  });
  const mission = new ThreeBlinks(world, 'NOVA', again);
  const f: Flight = { world, mission, lines: [], scores: [], moments: [], seconds: 0, fought: 0, done: false, lightDistance: Infinity };
  mission.onMoment = (m) => f.moments.push(m);
  world.bus.on('levelComplete', () => (f.done = true));
  for (; f.seconds < limit && !f.done && !mission.failed; f.seconds += DT) {
    mission.update(DT);
    const now = mission.dialogue.current;
    if (now && f.lines[f.lines.length - 1] !== now) f.lines.push(now);
    if (f.scores.length === 0 || f.scores[f.scores.length - 1] !== mission.score) f.scores.push(mission.score);
    if (mission.score === 'alone') f.fought += DT;
    const dt = DT * (mission.slowTo ?? 1);
    world.step({ dt, intent: mission.steer(pilot(mission, world, f.seconds)), view: viewAround(world) });
    mission.step(dt);
    if (mission.signal && !mission.signal.out) f.lightDistance = Math.min(f.lightDistance, mission.signal.distance);
  }
  return f;
}

/** Flies to whatever is pointed out, and shoots. In a fight it circles and gets out of the way of what comes at it. */
const skilled = (towardsLight = true): Pilot => (m, w, t) => {
  const p = w.player;
  const to = m.mark ?? (m.signal ? (towardsLight ? m.signal : m.home) : null);
  const fire = Math.sin(t * 2) > -0.3;
  if (to) {
    const d = Math.max(1, Math.hypot(to.x - p.x, to.y - p.y));
    return { moveX: (to.x - p.x) / d, moveY: (to.y - p.y) / d, fire };
  }
  let [x, y] = [Math.sin(t * 0.5) * 0.7, Math.cos(t * 0.5) * 0.7];
  for (const s of w.projectiles) {
    if (s.team !== 'alien') continue;
    const [dx, dy] = [p.x - s.x, p.y - s.y];
    const v = Math.max(1, Math.hypot(s.vx, s.vy));
    const along = (dx * s.vx + dy * s.vy) / v;
    if (along < 0 || along > 380) continue;
    const across = (-dx * s.vy + dy * s.vx) / v;
    if (Math.abs(across) > 80) continue;
    const side = across >= 0 ? 1 : -1;
    x += (-s.vy / v) * side * 1.6;
    y += (s.vx / v) * side * 1.6;
  }
  const n = Math.max(1, Math.hypot(x, y));
  return { moveX: x / n, moveY: y / n, fire };
};
/** Flies in wide circles and never dodges. */
const careless: Pilot = (m, _w, t) => {
  const to = skilled()(m, _w, t);
  return m.mark ? to : { moveX: Math.sin(t * 0.5) * 0.7, moveY: Math.cos(t * 0.5) * 0.7, fire: Math.sin(t * 2) > -0.3 };
};
/** Sits there. */
const asleep: Pilot = () => ({ moveX: 0, moveY: 0, fire: false });

describe('Three Blinks', () => {
  const flights = [2, 3, 7].map((seed) => fly(seed, skilled()));
  const straightToIt = (): Again => ({ bill: new Bill(), form: { toughness: 0.3, limit: 1 }, ease: 0 });

  it('can be won on the first try, in about twelve minutes', () => {
    for (const f of flights) {
      expect(f.done).toBe(true);
      expect(f.scores).toEqual(['yard', 'alone', null, 'yard', null]);
      expect(f.moments.filter((m) => m === 'gate').length).toBeGreaterThanOrEqual(6);
      expect(f.moments.filter((m) => m === 'dodge' || m === 'won' || m === 'lost')).toEqual(['dodge', 'won']);
      expect(f.seconds / 60).toBeGreaterThan(9);
      expect(f.seconds / 60).toBeLessThan(14);
      expect(f.fought / 60).toBeGreaterThan(6);
      expect(f.fought / 60).toBeLessThan(9);
    }
  });

  it('faces the first machines without being able to shoot them, and is not billed for the dodge', () => {
    const world = new World({
      leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 2, scripted: true,
    });
    const mission = new ThreeBlinks(world, 'NOVA');
    let there = 0;
    let knocks = -1;
    mission.onMoment = (m) => {
      if (m !== 'dodge') return;
      there = world.aliens.filter((a) => a.alive && a.def.damage > 0).length;
      knocks = mission.bill.knocks;
    };
    const pilot = skilled();
    let after = 0;
    for (let t = 0; t < 300 && after < 2; t += DT) {
      mission.update(DT);
      const dt = DT * (mission.slowTo ?? 1);
      world.step({ dt, intent: mission.steer(pilot(mission, world, t)), view: viewAround(world) });
      mission.step(dt);
      if (knocks >= 0) after += DT;
    }
    expect(there).toBeGreaterThan(0);
    expect(mission.bill.knocks).toBe(knocks);
  });

  it('is lost at 15% hull, and Barrow calls the machines off', () => {
    const f = fly(5, asleep, straightToIt());
    expect(f.mission.failed).toBe(true);
    expect(f.done).toBe(false);
    expect(f.world.stats.revivesUsed).toBe(0);
    expect(f.world.player.status).toBe('active');
    expect(f.world.player.hull / f.world.player.maxHull).toBeGreaterThanOrEqual(0.149);
    expect(f.moments).toContain('lost');
    expect(f.lines[f.lines.length - 1]!.text).toContain('rush back to base');
    const near = Math.min(...f.world.aliens.filter((a) => a.alive && a.def.damage > 0).map((a) => Math.hypot(a.x - f.world.player.x, a.y - f.world.player.y)));
    expect(near).toBeGreaterThan(900);
  });

  it('begins again with the machines, with the old bill and what it learned', () => {
    const lost = fly(5, asleep, straightToIt()).mission;
    lost.bill.knock();
    const next = fly(6, skilled(), { bill: lost.bill, form: lost.monitor.form, ease: 0 });
    expect(next.done).toBe(true);
    expect(next.moments).not.toContain('gate');
    expect(next.moments).not.toContain('dodge');
    expect(next.scores[0]).toBe('alone');
    expect(next.mission.bill).toBe(lost.bill);
    expect(next.seconds / 60).toBeLessThan(11);
  });

  it('gets easier from the third defeat in a row, until even a careless pilot wins', () => {
    let again = straightToIt();
    let tries = 0;
    for (let won = false; !won; tries++) {
      expect(tries).toBeLessThan(8);
      if (tries > 0) defeats.add(9);
      const f: Flight = fly(20 + tries, careless, again);
      won = f.done;
      again = { bill: f.mission.bill, form: f.mission.monitor.form, ease: defeats.ease(9) };
    }
    defeats.clear(9);
    expect(defeats.ease(9)).toBe(0);
  });

  it('lets the light be reached only when all is said, and lets it go out just then', () => {
    const [f] = flights;
    expect(f!.lightDistance).toBeGreaterThan(200);
    expect(f!.lightDistance).toBeLessThan(300);
    const order = f!.lines.map((l) => l.text);
    expect(order.indexOf('NOVA, come in...')).toBe(order.findIndex((t) => t.includes('it could be anything')) + 1);
    // Nobody has to follow it.
    expect(fly(3, skilled(false)).done).toBe(true);
  });

  it('never strands a pilot who ignores every arrow', () => {
    const f = fly(5, (_m, _w, t) => ({ moveX: Math.cos(t * 0.2), moveY: Math.sin(t * 0.2), fire: Math.sin(t * 2) > 0 }));
    expect(f.done || f.mission.failed).toBe(true);
  });

  it('fits every line in its panel, and nobody talks of days', () => {
    for (const { text } of flights[0]!.lines) {
      expect(text.length, text).toBeLessThanOrEqual(LINE_MAX);
      expect(text).not.toMatch(/\b(today|tonight|tomorrow|yesterday|day|night|morning)\b/i);
    }
  });
});

describe("Barrow's bill", () => {
  it('adds up, and puts the same damage together', () => {
    const b = new Bill();
    for (let i = 0; i < 8; i++) b.knock();
    expect(b.lines.slice(0, 3)).toEqual([{ label: 'WING PAINT', price: 2000 }, { label: 'BENT ANTENNA', price: 65 }, { label: 'MY FEELINGS', price: 10 }]);
    expect(b.summary[0]).toEqual({ label: 'WING PAINT', price: 2040, count: 2 });
    expect(b.summary.reduce((s, l) => s + l.price, 0)).toBe(b.total);
  });
});

describe('the signal', () => {
  it('is three blinks and a pause', () => {
    let on = 0;
    let was = 0;
    for (let t = 0; t < BLINK_PERIOD; t += 0.01) {
      const now = threeBlinks(t) > 0.5 ? 1 : 0;
      if (now > was) on++;
      was = now;
    }
    expect(on).toBe(3);
    expect(blinking(BLINK_PERIOD + 0.15)).toBeCloseTo(blinking(0.15));
    expect(blinking(-1)).toBe(0);
  });
});

describe('the hangar', () => {
  function play(script: HangarScript, order: Spot[], limit = 480): { lines: string[]; places: (Place | null)[]; seconds: number; blinks: number } {
    const out = { lines: [] as string[], places: [] as (Place | null)[], seconds: 0, blinks: 0 };
    script.onSound = (s) => (out.blinks += s === 'blink' ? 1 : 0);
    let last: Line | null = null;
    for (; out.seconds < limit && !script.done; out.seconds += DT) {
      script.update(DT);
      if (script.spots.length > 0) script.look(order.find((s) => script.spots.includes(s))!);
      script.press();
      const now = script.dialogue.current;
      if (now && now !== last) out.lines.push(now.text);
      last = now;
      if (out.places[out.places.length - 1] !== script.place) out.places.push(script.place);
    }
    return out;
  }

  it('lets the player look at everything, or walk straight to the ship', () => {
    const all = new HangarVisit('NOVA');
    const long = play(all, ['window', 'cup', 'pads', 'ship']);
    expect(all.done).toBe(true);
    const barrow = ['working', 'drill', 'standing', 'bill', 'working', null, 'hall'];
    expect(long.places).toEqual([null, 'hall', 'window', 'hall', 'cup', 'hall', 'pads', 'hall', ...barrow]);
    expect(long.blinks).toBe(3);
    expect(all.fixed).toBe(true);
    const straight = new HangarVisit('NOVA');
    const short = play(straight, ['ship']);
    expect(short.places).toEqual([null, 'hall', ...barrow]);
    expect(short.seconds).toBeLessThan(long.seconds);
    for (const l of long.lines) expect(l.length, l).toBeLessThanOrEqual(LINE_MAX);
  });

  it('waits for START ENGINES', () => {
    const v = new HangarVisit('NOVA');
    for (let t = 0; t < 420; t += DT) {
      v.update(DT);
      v.look('ship');
    }
    expect([v.button, v.done]).toEqual([true, false]);
  });

  it('ends without a word: the bill, then the signal and its answer on the monitor', () => {
    const bill = new HangarBill('NOVA', 4);
    const end = play(bill, []);
    expect(end.places).toEqual([null, 'wing', null, 'hall', 'cup', 'window', 'hall', null]);
    expect(end.blinks).toBe(6);
    expect(end.lines).toEqual([]);
    expect(bill.monitor).toBe(true);
  });
});
