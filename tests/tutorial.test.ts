import { describe, expect, it } from 'vitest';
import { COMMS_RANGE, SIGNAL_LOST_SECONDS } from '../src/config/arena';
import { TRAINING_WAVES } from '../src/config/levels';
import { defaultProfile, isProfile, migrate } from '../src/platform/profile';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import { World } from '../src/sim/World';
import { DONE, FIRST_STEP, nextStep, tipFor, TRAINING_STEP, TUTORIAL_STEPS } from '../src/tutorial/steps';
import { run } from './helpers';

const training = () => new World({
  leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: true,
  skill: newSkillRecord(), tech: 0, now: 0, seed: 2, training: true,
});

describe('tutorial script', () => {
  it('asks for one press before the first launch', () => {
    expect(TUTORIAL_STEPS.map((x) => x.target)).toEqual(['LAUNCH']);
    expect(nextStep(FIRST_STEP)).toBe(TRAINING_STEP);
    expect(nextStep(TRAINING_STEP)).toBe(DONE);
    expect(nextStep(DONE)).toBe(DONE);
  });

  it('gives each screen its tip once', () => {
    expect(tipFor('store', [])?.id).toBe('tip-store');
    expect(tipFor('store', ['tip-store'])).toBeUndefined();
    expect(tipFor('menu', [])).toBeUndefined();
  });

  it('v0.7 saves start the tutorial; new pilots start it too', () => {
    expect(defaultProfile().tutorial.step).toBe(FIRST_STEP);
    const v3 = { ...defaultProfile() } as Record<string, unknown>;
    delete v3.tutorial;
    const p = migrate(3, v3);
    expect(isProfile(p)).toBe(true);
    expect((p as ReturnType<typeof defaultProfile>).tutorial.step).toBe(FIRST_STEP);
  });
});

describe('training range', () => {
  it('holds each wave until the Commander releases it, and has no boss', () => {
    const w = training();
    expect(w.level.boss).toBeNull();
    expect(w.level.waves).toBe(TRAINING_WAVES.length);
    run(w, 5);
    expect(w.wave.number).toBe(0);
    w.trainingHold = false;
    run(w, 4);
    expect(w.wave.number).toBe(1);
    expect(w.trainingHold).toBe(true);
  });

  it('tows the ship back instead of losing it out of comms range', () => {
    const w = training();
    w.player.x = COMMS_RANGE + 400;
    run(w, SIGNAL_LOST_SECONDS + 1);
    expect(Math.hypot(w.player.x, w.player.y)).toBeLessThan(COMMS_RANGE);
    expect(w.player.status).toBe('active');
    expect(w.outcome).toBe('running');
  });
});
