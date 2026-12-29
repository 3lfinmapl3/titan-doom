/** The story's missions, in the order they are flown. */
export interface MissionInfo {
  name: string;
  /** The scene it opens with. */
  scene: 'cutscene' | 'hangarStory';
  /** Paid the first time. */
  exp: number;
  /** Said at the debrief. */
  line: string;
}

export const MISSIONS: readonly MissionInfo[] = [
  { name: 'THE ESCAPE', scene: 'cutscene', exp: 300, line: 'Held strong in chaos. Commendable indeed!' },
  { name: 'THREE BLINKS', scene: 'hangarStory', exp: 300, line: 'Paid in full. A deal is a deal.' },
];

/** The next mission to fly, or the last one when all have been flown (0-based). */
export const nextMission = (completed: number): number => Math.min(completed, MISSIONS.length - 1);
export const storyWaits = (completed: number): boolean => completed < MISSIONS.length;
