import { describe, expect, it } from 'vitest';
import { LINE_MAX } from '../src/story/cast';
import type { Line } from '../src/story/Dialogue';
import type { RoomPicture, RoomScript, RoomSound } from '../src/story/Room';
import { StationVisit } from '../src/story/StationVisit';
import { VioletHome } from '../src/story/VioletHome';

const DT = 1 / 60;

interface Walk {
  lines: string[];
  pictures: (RoomPicture | null)[];
  sounds: RoomSound[];
  seconds: number;
}

/** Walks through: `plan` is what gets tapped, one after the other; without a plan always the brightest brackets. */
function walk(script: RoomScript, plan: string[] = [], over: { skip?: boolean; each?: () => void; limit?: number } = {}): Walk {
  const out: Walk = { lines: [], pictures: [], sounds: [], seconds: 0 };
  script.onSound = (s) => out.sounds.push(s);
  let last: Line | null = null;
  for (; out.seconds < (over.limit ?? 600) && !script.done; out.seconds += DT) {
    script.update(DT);
    over.each?.();
    if (over.skip) script.skip();
    if (script.things.length > 0) {
      const next = plan[0] !== undefined && script.things.some((t) => t.id === plan[0]) ? plan.shift()! : script.things.find((t) => t.main)!.id;
      script.tap(next);
    } else if (script.canGoBack) script.back();
    script.press();
    const now = script.dialogue.current;
    if (now && now !== last) out.lines.push(now.text);
    last = now;
    if (out.pictures[out.pictures.length - 1] !== script.picture) out.pictures.push(script.picture);
  }
  return out;
}

describe('the station', () => {
  it('leads whoever follows the bright brackets to the Hammer', () => {
    const v = new StationVisit('NOVA');
    const w = walk(v);
    expect(v.done).toBe(true);
    expect(w.pictures).toEqual([null, 'deckHub', 'deckVoss', null, 'deckVoss', null, 'deckHub', 'deckBarrow', null,
      'galleryHub', 'galleryGlass', 'galleryHub', 'galleryGate', 'galleryHub', 'galleryLittle', null, 'hammer']);
    expect(w.seconds / 60).toBeLessThan(8);
    expect(v.map).toBe(false);
    expect(v.engines).toEqual({ falcon: 1, hammer: 1 });
    expect(w.sounds.indexOf('kick')).toBeGreaterThan(w.sounds.indexOf('cough'));
  });

  it('has something to say about everything, in any order, and no line that does not fit', () => {
    const v = new StationVisit('NOVA');
    const w = walk(v, ['wall', 'barrow', 'table', 'barrow', 'ship', 'voss']);
    expect(v.done).toBe(true);
    expect([...v.seen].sort()).toEqual(['barrow', 'door', 'gate', 'hammer', 'orders', 'ship', 'shy', 'table', 'voss', 'wall', 'windows']);
    expect(v.starLost).toBe(true);
    // The second time at the door Barrow only sends the player on.
    expect(w.lines.filter((l) => l === 'Now I am the one fixing it.')).toHaveLength(1);
    expect(w.lines).toContain("Go on, talk to him. He doesn't bite. I think.");
    for (const l of w.lines) expect(l.length, l).toBeLessThanOrEqual(LINE_MAX);
  });

  it('shows the gallery one thing after the other, and lights only the next', () => {
    const v = new StationVisit('NOVA');
    const lit = new Set<string>();
    walk(v, [], { each: () => {
      if (v.picture === 'galleryHub' && v.things.length > 0) lit.add(v.things.map((t) => (t.main ? t.id.toUpperCase() : t.id)).join(' '));
    } });
    expect([...lit]).toEqual(['WINDOWS', 'windows GATE', 'windows gate DOOR']);
  });

  it('keeps the map running until the picture is black, and changes the pose with the talk', () => {
    const v = new StationVisit('NOVA');
    const poses = new Set<string>();
    let cut = false;
    let map = false;
    walk(v, [], { each: () => {
      if (map && !v.map && v.picture !== null) cut ||= v.picture === 'deckVoss';
      map = v.map;
      if (v.figure && v.picture) poses.add(v.figure.pose);
    } });
    expect(cut).toBe(false);
    expect([...poses].filter((p) => p.startsWith('barrow_')).length).toBeGreaterThan(5);
    expect([...poses].filter((p) => p.startsWith('voss_')).length).toBe(4);
  });

  it('lets nobody past the Commander, and nothing be skipped the first time', () => {
    const v = new StationVisit('NOVA');
    walk(v, [], { skip: true, limit: 30, each: () => expect(v.canSkip).toBe(false) });
    expect(v.picture).toBe('deckVoss');
  });

  it('answers questions after the briefing as often as they are asked', () => {
    const v = new StationVisit('NOVA');
    const asked = [2, 0, 1, 2];
    const heard: string[] = [];
    let briefed = false;
    let last: Line | null = null;
    for (let t = 0; t < 400; t += DT) {
      v.update(DT);
      if (v.things.length > 0) v.tap('voss');
      if (v.choices.length > 0) {
        briefed = true;
        if (asked.length === 0) break;
        expect(v.choices).toHaveLength(3);
        v.choose(asked.shift()!);
      }
      const now = v.dialogue.current;
      if (briefed && now && now !== last) heard.push(now.text);
      last = now;
    }
    expect(heard.filter((l) => l === 'Now is no time for that!')).toHaveLength(2);
    expect(heard).toContain('Then the flight recorder. In one piece.');
    v.back();
    for (let t = 0; t < 2; t += DT) v.update(DT);
    expect([v.picture, v.choices.length]).toEqual(['deckHub', 0]);
  });

  it('goes by quickly for someone who has flown the mission before', () => {
    const v = new StationVisit('NOVA', true);
    expect(walk(v, [], { skip: true }).seconds).toBeLessThan(45);
    expect(v.done).toBe(true);
  });
});

describe('after the flight', () => {
  it('covers for Barrow, and ends with a lamp that blinks twice', () => {
    const v = new VioletHome('NOVA');
    const w = walk(v);
    expect(v.done).toBe(true);
    expect(w.lines).toContain('...No, Commander.');
    expect(w.pictures).toEqual([null, 'deckRecorder', null, 'sablePad', null, 'galleryDrawing', null, 'sablePad', null]);
    expect(w.sounds.filter((s) => s === 'blink')).toHaveLength(2);
    expect(v.lamp).toBe(0);
  });
});
