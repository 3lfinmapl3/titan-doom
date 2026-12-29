import { describe, expect, it } from 'vitest';
import { PROTECT_LEVELS, RANK_COUNT, REVIEW_LEVELS, standards, tasksFor } from '../src/config/ranks';
import { effectiveLevel } from '../src/config/levels';
import { hardnessSteps, isRankRecord, judgeLevel, newRankRecord, type RankRecord } from '../src/sim/director/rank';
import type { LevelReport } from '../src/sim/director/report';
import { emptyTeam, teamworkScore, type TeamStats } from '../src/sim/director/teamwork';
import { ALIENS } from '../src/config/aliens';
import { damageAlien, damageShip } from '../src/sim/combat';
import { makeWorld, run } from './helpers';

const squad = (over: Partial<TeamStats> = {}): TeamStats => ({ ...emptyTeam(3), fieldedSeconds: 200, formationSeconds: 180, goodCalls: 40, rescued: 40, jointKills: 900, coverKills: 900, ...over });

function report(score: number, over: Partial<LevelReport> = {}): LevelReport {
  return {
    level: 5, outcome: 'cleared', ranked: true, weapon: 'pulse', shotsFired: 100, shotsHit: 90, hullLeft: 0.9, revives: 0, maydays: 0,
    kills: 100, bestMultiKill: 40, supportKills: 30, bossBeaten: true, team: squad(), score, cleanWaves: 60, dodges: 5000,
    parts: { survival: score, accuracy: 0.95, evasion: score, tempo: score, threat: score, composure: score, discipline: 1, teamwork: score },
    ...over,
  };
}
const fly = (r: RankRecord, n: number, make: () => LevelReport) => Array.from({ length: n }, () => judgeLevel(r, make()));

describe('rank ladder', () => {
  it('starts Unranked and gives the first rank only after five good cleared levels', () => {
    const r = newRankRecord();
    expect(fly(r, 4, () => report(0.8)).some((v) => v.change)).toBe(false);
    expect(judgeLevel(r, report(0.8)).change).toEqual({ kind: 'first', from: -1, to: 0 });
    const weak = newRankRecord();
    fly(weak, 40, () => report(0.4));
    expect(weak.index).toBe(-1);
  });

  it('hours of mediocre play never add up to a promotion', () => {
    const r = newRankRecord();
    fly(r, 300, () => report(0.6));
    expect(r.index).toBe(0);
  });

  it('needs the tasks as well as the form, and moves one step at a time', () => {
    const r = newRankRecord();
    fly(r, 5, () => report(0.95));
    const lazy = () => report(0.95, { cleanWaves: 0, dodges: 0, bossBeaten: false, bestMultiKill: 0, supportKills: 0, revives: 1 });
    fly(r, 20, lazy);
    expect(r.index).toBe(0);
    const verdict = judgeLevel(r, report(0.95));
    expect(verdict.change).toBeNull(); // one level can't finish "3 levels without a revive"
    fly(r, 2, () => report(0.95));
    expect(r.index).toBe(1);
  });

  it('every rank can be reached by an excellent pilot', () => {
    const r = newRankRecord();
    fly(r, 400, () => report(0.95));
    expect(r.index).toBe(RANK_COUNT - 1);
  });

  it('above Cadet, a pilot who never flies with a squad stops climbing', () => {
    const r = newRankRecord();
    fly(r, 300, () => report(0.95, { team: emptyTeam(0), parts: { ...report(0.95).parts, teamwork: null } }));
    expect(r.index).toBe(3);
  });

  it('demotes only after protection, a review, and a run of poor levels; a good level clears the review', () => {
    const r = newRankRecord();
    fly(r, 30, () => report(0.95));
    const start = r.index;
    r.levels = 0;
    r.protect = PROTECT_LEVELS;
    r.form = [];
    const bad = () => report(0.3, { outcome: 'failed' });
    expect(fly(r, PROTECT_LEVELS - 1, bad).every((v) => !v.change && !v.review)).toBe(true);
    expect(judgeLevel(r, bad()).review).toBe('opened');
    expect(judgeLevel(r, report(0.8)).review).toBe('cleared');
    expect(r.index).toBe(start);
    expect(judgeLevel(r, bad()).review).toBe('opened');
    const last = fly(r, REVIEW_LEVELS, bad).pop()!;
    expect(last.change).toEqual({ kind: 'demoted', from: start, to: start - 1 });
  });

  it('keeps the enemies hard after a demotion, and keeps finished tasks', () => {
    const r: RankRecord = { ...newRankRecord(), index: 6, peak: 6, levels: 9 };
    const before = hardnessSteps(r);
    Object.assign(r, { index: 5, review: 0, levels: 0 });
    expect(hardnessSteps(r)).toBe(before);
    const idle = () => report(0.95, { cleanWaves: 0, dodges: 0, bossBeaten: false, bestMultiKill: 0, supportKills: 0 });
    fly(r, 12, idle);
    expect(r.index).toBe(6);
  });

  it('ignores unranked levels and validates saved records', () => {
    const r = newRankRecord();
    fly(r, 20, () => report(0.95, { ranked: false }));
    expect(r).toEqual(newRankRecord());
    expect(isRankRecord(r)).toBe(true);
    expect(isRankRecord({ ...r, index: 99 })).toBe(false);
    expect(isRankRecord({ ...r, tasks: ['x', 0, 0] })).toBe(false);
  });

  it('standards only get stricter, and every step has three different tasks', () => {
    for (let i = 0; i < RANK_COUNT - 1; i++) {
      expect(new Set(tasksFor(i).map((t) => t.kind)).size).toBe(3);
      if (i === 0) continue;
      expect(standards(i).form).toBeGreaterThan(standards(i - 1).form);
      expect(standards(i).revives).toBeLessThanOrEqual(standards(i - 1).revives);
    }
    expect(effectiveLevel(200)).toBeLessThanOrEqual(13);
    expect(effectiveLevel(3)).toBe(3);
  });
});

describe('teamwork', () => {
  it('rewards good calls and rescues over late calls and lost wingmen', () => {
    const good = teamworkScore(squad({ goodCalls: 3, rescued: 2, jointKills: 40, coverKills: 10 }), 80)!;
    const poor = teamworkScore(squad({ goodCalls: 0, lateCalls: 3, rescued: 0, lost: 2, jointKills: 5, coverKills: 0 }), 80)!;
    expect(good).toBeGreaterThan(poor + 0.4);
    expect(teamworkScore(emptyTeam(0), 50)).toBeNull();
    expect(teamworkScore(emptyTeam(2), 50)).toBeLessThan(0.5); // squad left at home
  });

  it('credits a well-timed call, joint and covering kills, and bringing a hurt wingman home', () => {
    const world = makeWorld({ squad: ['hammer'] });
    const wing = world.ships[1]!;
    const aliens = Array.from({ length: 9 }, (_, i) => world.spawnAlien(ALIENS.drone, 1500 + i * 60, 1500, { waveId: null, warping: false }));
    world.squad.meter = 100;
    run(world, 0.05);
    world.callIn(wing.id);
    run(world, 0.05);
    expect(world.team.goodCalls).toBe(1);
    run(world, 3);
    expect(wing.status).toBe('active');

    const a = aliens.find((x) => x.alive)!;
    a.hull = 1000;
    a.targetId = wing.id;
    const hit = { damage: 10, knockback: 0, spin: 0, stagger: 0, fromX: 0, fromY: 0 };
    damageAlien(world, a, { ...hit, sourceId: wing.id });
    const before = { ...world.team };
    damageAlien(world, a, { ...hit, damage: 5000, sourceId: world.player.id });
    expect(world.team.jointKills).toBe(before.jointKills + 1);
    expect(world.team.coverKills).toBe(before.coverKills + 1);

    wing.hull = wing.maxHull * 0.2;
    run(world, 0.05);
    world.sendBack(wing.id);
    run(world, 4);
    expect(wing.status).toBe('docked');
    expect(world.team.rescued).toBe(1);
  });

  it('counts a wingman shot down, and a mayday as a late call', () => {
    const world = makeWorld({ squad: ['hammer'], mode: 'lieutenant' });
    run(world, 0.05);
    world.player.hull = world.player.maxHull * 0.1;
    run(world, 0.05);
    expect(world.team.lateCalls).toBe(1);
    world.player.hull = world.player.maxHull;
    run(world, 3);
    damageShip(world, world.ships[1]!, 9999);
    expect(world.team.lost).toBe(1);
  });
});
