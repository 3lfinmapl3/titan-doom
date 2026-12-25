import { describe, expect, it } from 'vitest';
import { COMMS_RANGE } from '../src/config/arena';
import { defaultProfile, isNewcomer, isProfile, repairProfile } from '../src/platform/profile';
import { Rng } from '../src/core/rng';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { Dialogue, type Line } from '../src/story/Dialogue';
import { OpeningMission } from '../src/story/OpeningMission';
import { TOUCHDOWN_AT } from '../src/story/film/LandingFilm';
import { BOOM_AT, CHASE_SECONDS, OpeningFilm, REVEAL_SECONDS } from '../src/story/OpeningFilm';
import { OpeningPainter } from '../src/story/OpeningPainter';
import { CAST, LINE_MAX, blip } from '../src/story/cast';
import { PixelGrid } from '../src/story/pixel/PixelGrid';
import { moodLight, settle } from '../src/story/visor';
import { squadron } from '../src/story/squadrons';
import { ScriptRunner, until, wait, type Script } from '../src/story/script';
import { viewAround } from './helpers';

const DT = 1 / 60;

const scripted = (seed: number): World => new World({
  leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
});

interface Flight {
  world: World;
  mission: OpeningMission;
  lines: Line[];
  hints: Set<string>;
  seconds: number;
  done: boolean;
}

/** Flies the mission with a pilot function until it ends or time runs out. */
function fly(seed: number, name: string | null, pilot: (m: OpeningMission, w: World, t: number) => ControlIntent, limit = 700): Flight {
  const world = scripted(seed);
  const mission = new OpeningMission(world, name);
  const lines: Line[] = [];
  const hints = new Set<string>();
  let done = false;
  world.bus.on('levelComplete', () => (done = true));
  let t = 0;
  for (; t < limit && !done; t += DT) {
    mission.update(DT);
    if (mission.naming) mission.setName('NOVA');
    if (mission.hint) hints.add(mission.hint);
    const now = mission.dialogue.current;
    if (now && lines[lines.length - 1] !== now) lines.push(now);
    const dt = DT * (mission.slowTo ?? 1);
    world.step({ dt, intent: mission.steer(pilot(mission, world, t)), view: viewAround(world) });
    mission.step(dt);
  }
  return { world, mission, lines, hints, seconds: t, done };
}

/** Does what the arrow says. */
const willing = (m: OpeningMission, w: World, t: number): ControlIntent => ({
  moveX: Math.sin(t * 0.5) * 0.6, moveY: -0.8, fire: m.hint === 'charge' ? w.player.charge < 1 : Math.sin(t * 2) > -0.3,
});
/** Barely shoots and never dodges. */
const clumsy = (m: OpeningMission, w: World, t: number): ControlIntent => ({
  moveX: Math.sin(t * 0.3) * 0.4, moveY: -0.5, fire: m.hint === 'charge' ? w.player.charge < 1 : Math.sin(t * 2) > 0.55,
});

describe('opening mission', () => {
  it('can be finished by a player who follows the hints, whatever the seed', () => {
    for (const seed of [1, 7, 42, 99]) {
      const f = fly(seed, null, willing);
      expect(f.done, `seed ${seed}`).toBe(true);
      expect([...f.hints]).toEqual(['steer', 'fire', 'charge']);
      expect(f.world.stats.kills).toBeGreaterThan(40);
      expect(f.seconds / 60).toBeGreaterThan(7);
      expect(f.seconds / 60).toBeLessThan(8.5);
      expect(f.mission.field.tripped).toBeGreaterThan(0);
      expect(f.world.aliens.some((a) => a.alive)).toBe(false);
    }
  });

  it('works for a pilot who flies in circles or straight down', () => {
    for (const move of [(t: number) => [Math.cos(t), Math.sin(t)], () => [0, 1]] as const) {
      const f = fly(3, 'NOVA', (m, w, t) => {
        const [moveX, moveY] = move(t) as [number, number];
        return { ...willing(m, w, t), moveX, moveY };
      });
      expect(f.done).toBe(true);
    }
  });

  it('waits for the player instead of moving on without them', () => {
    const f = fly(5, 'NOVA', () => ({ moveX: 0, moveY: 0, fire: false }), 90);
    expect(f.done).toBe(false);
    expect(f.mission.hint).toBe('steer');
    expect(f.mission.controls).toEqual({ stick: true, fire: false });
  });

  it('starts at half hull, and the first mine always leaves a fifth', () => {
    for (const seed of [1, 2, 3]) {
      const world = scripted(seed);
      const m = new OpeningMission(world, 'NOVA');
      expect(world.player.hull / world.player.maxHull).toBeCloseTo(0.5);
      for (let t = 0; t < 90 && !m.controls.stick; t += DT) {
        m.update(DT);
        world.step({ dt: DT, intent: m.steer({ moveX: 1, moveY: 1, fire: false }), view: viewAround(world) });
        m.step(DT);
      }
      expect(m.controls.stick).toBe(true);
      expect(world.player.hull / world.player.maxHull).toBeCloseTo(0.2);
    }
  });

  it('never shoots the player down during the lessons', () => {
    // Under fire without shooting back for a long time.
    const f = fly(8, 'NOVA', (_m, _w, t) => ({ moveX: Math.sin(t), moveY: -1, fire: false }), 260);
    expect(f.mission.controls.fire).toBe(true);
    expect(f.world.stats.revivesUsed).toBe(0);
    expect(f.world.player.hull).toBeGreaterThan(0);
  });

  it('goes easier on a clumsy pilot, who still gets home', () => {
    const good = fly(1, 'NOVA', willing);
    const poor = fly(1, 'NOVA', clumsy);
    expect(poor.done).toBe(true);
    expect(poor.world.stats.revivesUsed).toBeLessThan(7);
    expect(poor.mission.monitor.toughness).toBeLessThan(good.mission.monitor.toughness);
    expect(poor.world.stats.kills).toBeLessThan(good.world.stats.kills);
  });

  it('lands her at the base before it ends', () => {
    const { mission } = fly(4, 'NOVA', willing);
    expect(mission.landing).toBeGreaterThan(TOUCHDOWN_AT + 1);
    expect(mission.controls).toEqual({ stick: false, fire: false });
  });

  it('brings bigger squadrons to a better pilot', () => {
    const hull = (t: number): number => squadron(3, t, false, new Rng(1)).reduce((s, d) => s + d.hull, 0);
    expect(hull(1)).toBeGreaterThan(hull(0.5) * 1.3);
    expect(hull(0.5)).toBeGreaterThan(hull(0) * 1.3);
    expect(squadron(3, 0.5, true, new Rng(1)).length).toBeGreaterThan(squadron(3, 0.5, false, new Rng(1)).length);
  });

  it('leaves comms range without consequence', () => {
    const f = fly(2, 'NOVA', willing);
    expect(Math.hypot(f.world.player.x, f.world.player.y)).toBeGreaterThan(COMMS_RANGE);
    expect(f.world.signal.secondsLeft).toBeNull();
    expect(f.world.stats.shipsLost).toBe(0);
  });

  it('uses the chosen name, and fits every line in its panel', () => {
    const { lines } = fly(1, null, willing);
    expect(lines.some((l) => l.text === "Commander Voss... it's me, NOVA...")).toBe(true);
    const longest = fly(1, 'W'.repeat(12), willing).lines;
    for (const l of [...lines, ...longest]) {
      expect(l.text.length, l.text).toBeLessThanOrEqual(LINE_MAX);
    }
  });

  it('puts the ship\'s own messages on the comms panel, not in anyone\'s mouth', () => {
    const world = scripted(1);
    const m = new OpeningMission(world, 'NOVA');
    const notes: string[] = [];
    for (let t = 0; t < 90 && !m.controls.stick; t += DT) {
      m.update(DT);
      if (m.radio && notes[notes.length - 1] !== m.radio.text) {
        notes.push(m.radio.text);
        // The console is away again before the commander calls.
        expect(m.dialogue.current).toBeNull();
      }
      world.step({ dt: DT, intent: m.steer({ moveX: 0, moveY: 0, fire: false }), view: viewAround(world) });
      m.step(DT);
    }
    for (let i = 0; i < 5; i++) m.update(DT);
    expect(notes).toEqual(['Reconnecting', 'Connected', 'Critical Health. Disabling auto-pilot.']);
  });

  it('changes the music with the story: calm, hunted, calm, hunted, silence, home', () => {
    const scores: (string | null)[] = [];
    fly(6, 'NOVA', (m, w, t) => {
      if (scores[scores.length - 1] !== m.score) scores.push(m.score);
      return willing(m, w, t);
    });
    expect(scores).toEqual(['calm', 'hunted', 'calm', 'hunted', null, 'home']);
  });

  it('gives the controls only when it is time', () => {
    const world = scripted(1);
    const m = new OpeningMission(world, 'NOVA');
    const pressed = m.steer({ moveX: 1, moveY: 1, fire: true });
    expect(pressed.fire).toBe(false);
    expect(pressed.moveY).toBeLessThan(0);
  });
});

describe('visor light', () => {
  it('shows grief by burning low, never by going past full', () => {
    const over = (mood: 'calm' | 'stern' | 'alert' | 'grief'): number[] => Array.from({ length: 200 }, (_, i) => moodLight(mood, i * 0.07, i % 2 === 0).lamp);
    expect(Math.max(...over('grief'))).toBeLessThan(Math.min(...over('calm')) * 0.6);
    for (const mood of ['calm', 'stern', 'alert', 'grief'] as const) {
      expect(Math.max(...over(mood))).toBeLessThanOrEqual(1);
      expect(Math.min(...over(mood))).toBeGreaterThan(0.05);
    }
  });

  it('sinks into grief slowly and flares up fast', () => {
    const [low, high] = [{ lamp: 0.2, spill: 0.1 }, { lamp: 1, spill: 0.6 }];
    expect(settle(high, low, 0.1).lamp).toBeGreaterThan(0.7);
    expect(settle(low, high, 0.1).lamp).toBeGreaterThan(0.8);
  });
});

describe('story tools', () => {
  it('runs a script in order and honours timeouts', () => {
    const log: string[] = [];
    function* script(): Script {
      log.push('a');
      yield wait(1);
      log.push('b');
      yield until(() => false, 2);
      log.push('c');
    }
    const r = new ScriptRunner(script());
    r.update(0);
    r.update(0.5);
    expect(log).toEqual(['a']);
    r.update(0.6);
    expect(log).toEqual(['a', 'b']);
    r.update(2.1);
    expect([log, r.done]).toEqual([['a', 'b', 'c'], true]);
  });

  it('gives every speaker a sound of their own, silent between words', () => {
    const tune = (who: 'pilot' | 'voss', text: string): (number | null)[] => Array.from(text, (_, i) => blip(CAST[who].voice, text, i));
    expect(tune('pilot', 'aaaa')).not.toEqual(tune('voss', 'aaaa'));
    expect(tune('pilot', '. . .').every((v) => v === null)).toBe(true);
    expect(tune('pilot', 'Home')).toEqual(tune('pilot', 'Home'));
    expect(Math.max(...tune('voss', 'the quick brown fox').map((v) => v ?? 0))).toBeLessThan(200);
  });

  it('lets a tap finish a line, then move on', () => {
    const d = new Dialogue();
    const said = d.say({ speaker: { who: 'pilot', mood: 'calm' }, text: 'A line that takes a while to type.', layout: 'field' });
    d.update(0.1);
    expect(d.shown).toBeLessThan(d.current!.text.length);
    d.tap();
    expect(d.shown).toBe(d.current!.text.length);
    d.tap();
    expect(said()).toBe(true);
  });
});

describe('opening cutscene', () => {
  const art = { sky: new PixelGrid(500, 310).rect(0, 0, 500, 310, 0x101020), falcon: new PixelGrid(64, 64).rect(20, 10, 24, 44, 0x808080) };

  it('fills every pixel and depends on time alone', () => {
    const p = new OpeningPainter(art, 420);
    const again = new OpeningPainter(art, 420);
    for (const t of [0, 3, BOOM_AT + 0.05, BOOM_AT + 1, REVEAL_SECONDS - 0.1]) {
      const frame = Uint8ClampedArray.from(p.reveal(t).data);
      expect(frame.every((v, i) => i % 4 !== 3 || v === 255)).toBe(true);
      const second = again.reveal(t).data;
      expect(frame.every((v, i) => v === second[i])).toBe(true);
    }
    for (const t of [0, 3, CHASE_SECONDS - 0.05]) expect(p.chase(t).filled(210, 135)).toBe(true);
  });

  it('lets every alien bolt fly right out of the picture', () => {
    const film = new OpeningFilm(600);
    let before = film.shots(0);
    let left = 0;
    for (let t = 0; t < CHASE_SECONDS; t += 1 / 120) {
      const now = film.shots(t);
      // Bolts leave the list oldest first.
      if (now[0] && before[0] && now[0].size < before[0].size) {
        const [x, y] = before[0].head;
        expect(x < 0 || x > 600 || y < 0 || y > 270, `${x},${y}`).toBe(true);
        left++;
      }
      before = now;
    }
    expect(left).toBeGreaterThan(10);
  });

  it('throws the Falcon clear without jumps, and flies it out of the picture', () => {
    const film = new OpeningFilm(600);
    let last = film.falcon(0.3)!;
    for (let a = 0.3; a < REVEAL_SECONDS - BOOM_AT; a += 1 / 60) {
      const p = film.falcon(a)!;
      expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(18);
      expect(Math.abs(p.heading - last.heading)).toBeLessThan(0.15);
      last = p;
    }
    expect(last.x - 40 * last.scale).toBeGreaterThan(600);
    expect(last.thrust).toBe(1);
  });
});

describe('story progress', () => {
  it('shows the short menu only to someone who has done nothing', () => {
    const p = defaultProfile();
    expect(isNewcomer(p)).toBe(true);
    p.story.completed = 1;
    expect(isNewcomer(p)).toBe(false);
    expect(isNewcomer({ ...defaultProfile(), exp: 40 })).toBe(false);
  });

  it('is added to older saves without touching the rest', () => {
    const { story: _s, ...old } = { ...defaultProfile(), exp: 900, bestLevel: 6, level: 6 };
    expect(isProfile(old)).toBe(false);
    const p = repairProfile(old);
    expect(p.story).toEqual({ completed: 0, openingSeen: false, look: 'painted' });
    expect([p.exp, p.level, p.pilot.id]).toEqual([900, 6, old.pilot.id]);
    expect(isNewcomer(p)).toBe(false);
  });
});
