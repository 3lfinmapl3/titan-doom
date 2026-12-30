/** The story's missions, in the order they are flown. */
import { ACTS } from './acts';

export interface MissionInfo {
  name: string;
  /** As it stands on the dark screen before it begins. */
  title: string;
  /** The scene it opens with. */
  scene: 'cutscene' | 'hangarStory' | 'deckStory';
  /** Paid the first time. */
  exp: number;
  /** Said at the debrief. */
  line: string;
}

export const MISSIONS: readonly MissionInfo[] = [
  { name: 'THE ESCAPE', title: 'The Escape', scene: 'cutscene', exp: 300, line: 'Held strong in chaos. Commendable indeed!' },
  { name: 'THREE BLINKS', title: 'Three Blinks', scene: 'hangarStory', exp: 300, line: 'Paid in full. A deal is a deal.' },
  { name: 'VIOLET', title: 'VIOLET', scene: 'deckStory', exp: 300, line: 'The lane is open. Four thousand say thank you.' },
];

export const chapterTitle = (index: number): string => `ACT - ${ACTS[0]!.number} : ${MISSIONS[index]!.title}`;

/** The next mission to fly, or the last one when all have been flown (0-based). */
export const nextMission = (completed: number): number => Math.min(completed, MISSIONS.length - 1);
export const storyWaits = (completed: number): boolean => completed < MISSIONS.length;
