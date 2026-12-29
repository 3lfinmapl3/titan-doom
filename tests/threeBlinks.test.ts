import { describe, expect, it } from 'vitest';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { Bill } from '../src/story/Bill';
import { BLINK_PERIOD, blinking, threeBlinks } from '../src/story/blinks';
import { LINE_MAX } from '../src/story/cast';
import type { Line } from '../src/story/Dialogue';
import { HangarBill, HangarVisit, type HangarScript, type Place, type Spot } from '../src/story/HangarVisit';
import type { StoryMoment } from '../src/story/StoryMission';
import { ThreeBlinks } from '../src/story/ThreeBlinks';
import { viewAround } from './helpers';

const DT = 1 / 60;
type Pilot = (m: ThreeBlinks, w: World, t: number) => ControlIntent;

interface Flight {
  world: World;
  mission: ThreeBlinks;
  lines: Line[];
  scores: (string | null)[];
  moments: StoryMoment[];
  seconds: number;
  done: boolean;
  /** Seconds at which each score began. */
  began: number[];
  lightDistance: number;
}

function fly(seed: number, pilot: Pilot, limit = 900): Flight {
  const world = new World({
    leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
  });
  const mission = new ThreeBlinks(world, 'NOVA');
  const f: Flight = { world, mission, lines: [], scores: [], moments: [], seconds: 0, done: false, began: [], lightDistance: Infinity };
  mission.onMoment = (m) => f.moments.push(m);
  world.bus.on('levelComplete', () => (f.done = true));
  for (; f.seconds < limit && !f.done; f.seconds += DT) {
    mission.update(DT);
    const now = mission.dialogue.current;
    if (now && f.lines[f.lines.length - 1] !== now) f.lines.push(now);
    if (f.scores.length === 0 || f.scores[f.scores.length - 1] !== mission.score) {
      f.scores.push(mission.score);
      f.began.push(f.seconds);
    }
    world.step({ dt: DT, intent: mission.steer(pilot(mission, world, f.seconds)), view: viewAround(world) });
    mission.step(DT);
    if (mission.signal) f.lightDistance = Math.min(f.lightDistance, Math.hypot(mission.signal.x - world.player.x, mission.signal.y - world.player.y));
  }
  return f;
}

/** Flies to whatever the arrow points at, and shoots. */
const willing = (towardsLight: boolean): Pilot => (m, w, t) => {
  const p = w.player;
  const to = m.mark ?? (m.signal ? (towardsLight ? m.signal : m.home) : null);
  const fire = Math.sin(t * 2) > -0.3;
  if (!to) return { moveX: Math.sin(t * 0.5) * 0.7, moveY: Math.cos(t * 0.5) * 0.7, fire };
  const d = Math.max(1, Math.hypot(to.x - p.x, to.y - p.y));
  return { moveX: (to.x - p.x) / d, moveY: (to.y - p.y) / d, fire };
};

describe('Three Blinks', () => {
  it('can be finished, whatever the seed, in about six minutes', () => {
    let byYard = 0;
    for (const seed of [1, 7, 42]) {
      const f = fly(seed, willing(true));
      expect(f.done, `seed ${seed}`).toBe(true);
      expect(f.scores).toEqual(['yard', null, 'alone', null]);
      expect(f.moments.filter((m) => m === 'gate').length).toBeGreaterThanOrEqual(6);
      expect(f.seconds / 60, `seed ${seed}`).toBeGreaterThan(4);
      expect(f.seconds / 60, `seed ${seed}`).toBeLessThan(9);
      byYard += f.world.hazards.kills;
    }
    expect(byYard).toBeGreaterThan(0);
  });

  it('never strands a pilot who ignores every arrow', () => {
    const f = fly(5, (_m, _w, t) => ({ moveX: Math.cos(t * 0.2), moveY: Math.sin(t * 0.2), fire: Math.sin(t * 2) > 0 }));
    expect(f.done).toBe(true);
  });

  it('keeps the light out of reach, and remembers who followed it', () => {
    const followed = fly(3, willing(true));
    expect(followed.lightDistance).toBeGreaterThan(600);
    expect(followed.mission.obeyed).toBe(false);
    expect(fly(3, willing(false)).mission.obeyed).toBe(true);
  });

  it('breaks the music off in the middle of the word', () => {
    const f = fly(2, willing(false));
    const last = f.lines.find((l) => l.text.endsWith('co-'))!;
    const next = f.lines[f.lines.indexOf(last) + 1]!;
    expect(next.text).toBe('...Barrow. Do you see that?');
    expect(f.mission.score).toBeNull();
  });

  it('fits every line in its panel, and nobody talks of days', () => {
    for (const { text } of fly(1, willing(true)).lines) {
      expect(text.length, text).toBeLessThanOrEqual(LINE_MAX);
      expect(text).not.toMatch(/\b(today|tonight|tomorrow|yesterday|day|night|morning)\b/i);
    }
  });
});

describe("Barrow's bill", () => {
  it('adds up, and puts the same damage together', () => {
    const b = new Bill();
    for (let i = 0; i < 8; i++) b.knock();
    expect(b.lines.slice(0, 3)).toEqual([{ label: 'WING PAINT', price: 40 }, { label: 'BENT ANTENNA', price: 65 }, { label: 'MY FEELINGS', price: 10 }]);
    expect(b.summary[0]).toEqual({ label: 'WING PAINT', price: 80, count: 2 });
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
    const all = new HangarVisit();
    const long = play(all, ['window', 'cup', 'pads', 'ship']);
    expect(all.done).toBe(true);
    expect(long.places).toEqual([null, 'hall', 'window', 'hall', 'cup', 'hall', 'pads', 'hall', 'working', 'bill', 'voss', 'beads', 'voss', 'bill', 'hall']);
    expect(long.blinks).toBe(3);
    const straight = new HangarVisit();
    const short = play(straight, ['ship']);
    expect(straight.done).toBe(true);
    expect(short.lines).not.toContain("Lark's cup. Nobody has the heart to move it.");
    expect(short.seconds).toBeLessThan(long.seconds);
    for (const l of long.lines) expect(l.length, l).toBeLessThanOrEqual(LINE_MAX);
  });

  it('waits for START ENGINES', () => {
    const v = new HangarVisit();
    for (let t = 0; t < 420; t += DT) {
      v.update(DT);
      v.look('ship');
    }
    expect([v.button, v.done]).toEqual([true, false]);
  });

  it('ends on the signal and its answer, and Voss knows who listened', () => {
    const end = play(new HangarBill(true, 4), []);
    expect(end.places).toEqual([null, 'wing', null, 'hall', 'cup', 'window', 'hall', null]);
    expect(end.blinks).toBe(6);
    expect(end.lines).toContain('You came back when I called, Cadet.');
    expect(play(new HangarBill(false, 4), []).lines).toContain('...You disobeyed a direct order, Cadet.');
  });
});
