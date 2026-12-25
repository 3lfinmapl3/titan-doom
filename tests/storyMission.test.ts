import { describe, expect, it } from 'vitest';
import { COMMS_RANGE } from '../src/config/arena';
import { defaultProfile, isNewcomer, isProfile, repairProfile } from '../src/platform/profile';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent } from '../src/sim/types';
import { World } from '../src/sim/World';
import { Dialogue, type Line } from '../src/story/Dialogue';
import { OpeningMission } from '../src/story/OpeningMission';
import { BOOM_AT, CHASE_SECONDS, OpeningFilm, REVEAL_SECONDS } from '../src/story/OpeningFilm';
import { OpeningPainter } from '../src/story/OpeningPainter';
import { commColumns, commRows } from '../src/story/pixel/commPanel';
import { drawText, wrapText } from '../src/story/pixel/font';
import { PixelGrid } from '../src/story/pixel/PixelGrid';
import { ScriptRunner, until, wait, type Script } from '../src/story/script';
import { viewAround } from './helpers';

const DT = 1 / 60;

interface Flight {
  world: World;
  mission: OpeningMission;
  lines: Line[];
  hints: Set<string>;
  seconds: number;
  done: boolean;
}

/** Flies the mission with a pilot function until it ends or time runs out. */
function fly(seed: number, name: string | null, pilot: (m: OpeningMission, w: World, t: number) => ControlIntent, limit = 240): Flight {
  const world = new World({
    leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed, scripted: true,
  });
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
  moveX: Math.sin(t * 0.5) * 0.6, moveY: -0.8, fire: m.hint === 'charge' ? w.player.charge < 1 : true,
});

describe('opening mission', () => {
  it('can be finished by a player who follows the hints, whatever the seed', () => {
    for (const seed of [1, 7, 42, 99]) {
      const f = fly(seed, null, willing);
      expect(f.done, `seed ${seed}`).toBe(true);
      expect([...f.hints]).toEqual(['steer', 'fire', 'charge']);
      expect(f.world.stats.kills).toBe(11);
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

  it('never costs the ship, and mines do no damage', () => {
    // Under fire without shooting back for a long time.
    const f = fly(8, 'NOVA', (m, _w, t) => ({ moveX: Math.sin(t), moveY: -1, fire: m.controls.fire && t > 150 && m.hint !== 'charge' }), 260);
    expect(f.world.stats.shipsLost).toBe(0);
    expect(f.world.player.hull).toBeGreaterThan(0);
    const g = fly(8, 'NOVA', willing);
    expect(g.world.player.hull).toBeGreaterThan(0);
  });

  it('leaves comms range without consequence', () => {
    const f = fly(2, 'NOVA', willing);
    expect(Math.hypot(f.world.player.x, f.world.player.y)).toBeGreaterThan(COMMS_RANGE);
    expect(f.world.signal.secondsLeft).toBeNull();
    expect(f.world.stats.shipsLost).toBe(0);
  });

  it('uses the chosen name, and fits every line in its panel', () => {
    const { lines } = fly(1, null, willing);
    expect(lines.some((l) => l.text.includes('Cadet NOVA'))).toBe(true);
    const longest = fly(1, 'W'.repeat(12), willing).lines;
    for (const l of [...lines, ...longest]) {
      const rows = wrapText(l.text, commColumns(l.layout));
      expect(rows.length, l.text).toBeLessThanOrEqual(commRows(l.layout));
      for (const ch of l.text.replaceAll(' ', '')) {
        let lit = 0;
        drawText(ch, 0, 0, () => lit++);
        expect(lit, `glyph ${ch}`).toBeGreaterThan(0);
      }
    }
  });

  it('gives the controls only when it is time', () => {
    const world = new World({ leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false, skill: newSkillRecord(), tech: 0, now: 1, seed: 1, scripted: true });
    const m = new OpeningMission(world, 'NOVA');
    const pressed = m.steer({ moveX: 1, moveY: 1, fire: true });
    expect(pressed.fire).toBe(false);
    expect(pressed.moveY).toBeLessThan(0);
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

  it('lets a tap finish a line, then move on', () => {
    const d = new Dialogue();
    const said = d.say({ speaker: { who: 'pilot' }, text: 'A line that takes a while to type.', layout: 'field' });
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
