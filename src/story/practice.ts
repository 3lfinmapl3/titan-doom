/** Barrow's old drones: they don't shoot, they barely fly. */
import { ALIENS, type AlienDef } from '../config/aliens';

export const PRACTICE_DRONES = 3;
export const practiceLook = (i: number): string => `story-practice-${i % PRACTICE_DRONES}`;

export const practiceDrone = (i: number, speed: number): AlienDef => ({
  ...ALIENS.stinger, name: 'Practice Drone', behaviour: 'swarmer', color: 0xff9a3c, look: practiceLook(i),
  hull: 55, damage: 0, speed, radius: 24, drawScale: 3.4, chaser: false, flees: false, techChance: 0,
});
