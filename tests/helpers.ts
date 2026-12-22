import type { DifficultyMode } from '../src/config/difficulty';
import type { ShipId } from '../src/config/ships';
import { newSkillRecord } from '../src/sim/director/SkillRecord';
import type { ControlIntent, ViewRect } from '../src/sim/types';
import { World } from '../src/sim/World';

export function makeWorld(opts: { lead?: ShipId; squad?: ShipId[]; level?: number; mode?: DifficultyMode; seed?: number; tech?: number } = {}): World {
  return new World({
    leadShip: opts.lead ?? 'falcon',
    squad: opts.squad ?? [],
    level: opts.level ?? 1,
    mode: opts.mode ?? 'adaptive',
    emergencyCalls: true,
    skill: newSkillRecord(),
    tech: opts.tech ?? 0,
    now: 1_000_000,
    seed: opts.seed ?? 1,
  });
}

export const idle: ControlIntent = { moveX: 0, moveY: 0, fire: false };

export function viewAround(world: World): ViewRect {
  return { x: world.player.x - 1100, y: world.player.y - 540, width: 2200, height: 1080 };
}

/** Run the world for `seconds` with a fixed intent. */
export function run(world: World, seconds: number, intent: ControlIntent = idle): void {
  for (let i = 0; i < seconds * 60; i++) world.step({ dt: 1 / 60, intent, view: viewAround(world) });
}
