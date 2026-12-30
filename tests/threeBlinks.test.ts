import { describe, expect, it } from 'vitest';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { Bill } from '../src/story/Bill';
import { BLINK_PERIOD, blinking, threeBlinks } from '../src/story/blinks';
import { LINE_MAX } from '../src/story/cast';
import { CORNER, Signal } from '../src/story/Signal';
import { defeats } from '../src/story/defeats';
import type { Line } from '../src/story/Dialogue';
import { HangarBill, HangarVisit, type HangarScript, type Place, type Spot } from '../src/story/HangarVisit';
import type { StoryMoment } from '../src/story/StoryMission';
import { ThreeBlinks } from '../src/story/ThreeBlinks';
import type { Again } from '../src/story/WaveMission';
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
  /** Machines that came, wave by wave, and places where the light blinked. */
  waves: number;
  corners: number;
}

function fly(seed: number, pilot: Pilot, again: Again | null = null, limit = 1500): Flight {
  const world = new World({
    leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
  });
  const mission = new ThreeBlinks(world, 'NOVA', again);
  const f: Flight = { world, mission, lines: [], scores: [], moments: [], seconds: 0, fought: 0, done: false, waves: 0, corners: 0 };
  const begin = mission.monitor.begin.bind(mission.monitor);
  mission.monitor.begin = (enemies = 0, hull = 0): void => {
    if (enemies > 0) f.waves++;
    begin(enemies, hull);
  };
  let spot = '';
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
    const s = mission.signal;
    if (s && s.lit > 0.9 && `${s.x}` !== spot) {
      const moved = spot === '' || Math.hypot(s.x - Number(spot.split('|')[0]), s.y - Number(spot.split('|')[1])) > 500;
      if (moved) f.corners++;
      spot = `${s.x}|${s.y}`;
    }
  }
  return f;
}

/** Flies to whatever is pointed out, and shoots. In a fight it circles and gets out of the way of what comes at it. */
const skilled = (towardsLight = true): Pilot => (m, w, t) => {
  const p = w.player;
  const to = m.mark ?? (m.signal && towardsLight ? m.signal : m.gps ? m.home : null);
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
  return m.mark || m.signal || m.gps ? to : { moveX: Math.sin(t * 0.5) * 0.7, moveY: Math.cos(t * 0.5) * 0.7, fire: Math.sin(t * 2) > -0.3 };
};
/** Sits there. */
const asleep: Pilot = () => ({ moveX: 0, moveY: 0, fire: false });

describe('Three Blinks', () => {
  const tries = [2, 3, 7, 11].map((seed) => fly(seed, skilled()));
  const flights = tries.filter((f) => f.done);
  const straightToIt = (): Again => ({ bill: new Bill(), form: { toughness: 0.3, limit: 1 }, ease: 0 });

  it('is usually won on the first try, in about six minutes', () => {
    expect(flights.length).toBeGreaterThanOrEqual(3);
    for (const f of flights) {
      expect(f.done).toBe(true);
      expect(f.scores).toEqual(['yard', 'alone', null, 'yard', null, 'yard']);
      expect(f.moments.filter((m) => m === 'gate').length).toBeGreaterThanOrEqual(6);
      expect(f.moments.filter((m) => m === 'dodge' || m === 'won' || m === 'lost')).toEqual(['dodge', 'won']);
      expect(f.seconds / 60).toBeGreaterThan(4.5);
      expect(f.seconds / 60).toBeLessThan(8);
      expect([5, 6]).toContain(f.waves);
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
    expect(near).toBeGreaterThan(500);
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

  it('blinks in a corner, leads the pilot on twice, and is gone before the last one is reached', () => {
    for (const f of flights) {
      // Once for the conversation, twice to follow, once more; then Voss.
      expect(f.corners).toBe(4);
      const order = f.lines.map((l) => l.text);
      expect(order.indexOf('NOVA, come in...')).toBe(order.findIndex((t) => t.includes('it could be anything')) + 1);
    }
    // Nobody has to follow it.
    expect(fly(3, skilled(false)).done).toBe(true);
  });

  it('shines only from beyond the picture, in short bursts', () => {
    const world = new World({
      leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 2, scripted: true,
    });
    const s = new Signal(world);
    s.blink(CORNER.topRight);
    let lit = 0;
    for (let t = 0; t < 30; t += DT) {
      s.step(DT);
      lit += s.lit > 0 ? DT : 0;
    }
    expect(lit).toBeLessThan(1.2);
    s.blink(CORNER.topRight);
    s.step(0.15);
    expect(s.lit).toBeGreaterThan(0.9);
    Object.assign(world.player, { x: s.x + 600, y: s.y });
    expect(s.lit).toBe(0);
    expect(s.reached).toBe(false);
    Object.assign(world.player, { x: s.x, y: s.y });
    expect(s.reached).toBe(true);
  });

  it('leaves the way back to the base to the player', () => {
    const world = new World({
      leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 3, scripted: true,
    });
    const mission = new ThreeBlinks(world, 'NOVA', straightToIt());
    const pilot = skilled();
    let steered = 0;
    let home = 0;
    let done = false;
    world.bus.on('levelComplete', () => (done = true));
    for (let t = 0; t < 900 && !done && !mission.failed; t += DT) {
      mission.update(DT);
      const input = pilot(mission, world, t);
      const intent = mission.steer(input);
      if (mission.gps) {
        home += DT;
        if (intent.moveX === input.moveX && intent.moveY === input.moveY) steered += DT;
      }
      const dt = DT * (mission.slowTo ?? 1);
      world.step({ dt, intent, view: viewAround(world) });
      mission.step(dt);
    }
    expect(done).toBe(true);
    expect(home).toBeGreaterThan(10);
    expect(home).toBeLessThan(40);
    // All but the last moment, when the ship flies on by herself.
    expect(steered).toBeGreaterThan(home - 0.3);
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

  it('lights one thing after the other, and only that one can be tapped', () => {
    const all = new HangarVisit('NOVA');
    const offered = new Set<string>();
    const look = all.look.bind(all);
    all.look = (s): void => {
      offered.add(all.spots.join());
      look('ship');
      look(s);
    };
    const long = play(all, ['window', 'cup', 'pads', 'ship']);
    expect(all.done).toBe(true);
    const barrow = ['working', 'drill', 'standing', 'upright', 'bill', 'working', null, 'hall'];
    expect(long.places).toEqual([null, 'hall', 'pads', 'hall', 'window', 'hall', 'cup', 'hall', ...barrow]);
    expect([...offered]).toEqual(['pads', 'window', 'cup', 'ship']);
    expect(long.blinks).toBe(3);
    expect(all.fixed).toBe(true);
    for (const l of long.lines) expect(l.length, l).toBeLessThanOrEqual(LINE_MAX);
  });

  it('waits for START ENGINES', () => {
    const v = new HangarVisit('NOVA');
    for (let t = 0; t < 420; t += DT) {
      v.update(DT);
      for (const s of v.spots) v.look(s);
    }
    expect([v.button, v.done]).toEqual([true, false]);
  });

  it('ends without a word: the bill, then the signal and its answer on the monitor', () => {
    const bill = new HangarBill('NOVA', 4);
    const watched = new Set<Place | null>();
    const update = bill.update.bind(bill);
    bill.update = (dt): void => {
      update(dt);
      if (bill.monitor && bill.place) watched.add(bill.place);
    };
    const end = play(bill, []);
    expect(end.places).toEqual([null, 'wing', null, 'window', null, 'hall', null]);
    expect(end.blinks).toBe(6);
    expect(end.lines).toEqual([]);
    expect([...watched]).toEqual(['window']);
  });
});
