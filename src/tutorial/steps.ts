/**
 * What the Commander says on the menu screens. Pure data: which screen a step
 * lives on, what is said ({pilot} is the player's name), and the button it asks
 * for. The first mission has taught the pilot to fly, so there is one step
 * before the first launch and nothing else in the way.
 *
 * - `target`: the button the recruit must press (everything else is blocked).
 *   Pressing it does what the button always does, and moves to the next step.
 * - no target: the Commander's NEXT button moves on.
 *
 * TIPS are single remarks, each given once, the first time a screen is opened.
 * Battle lessons (training level and the squad lesson) are in BattleTutor.
 */
import { CAST } from '../story/cast';

export type TutorScene = 'menu' | 'store' | 'fleet';

export interface TutorialStep {
  id: string;
  scene: TutorScene;
  text: string;
  target?: string;
}

export const COMMANDER_NAME = CAST.voss.title;

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'm1', scene: 'menu', target: 'LAUNCH', text: 'There you are, {pilot}. The deck crew has your ship warm. The swarm knows where we live now, so let us go and meet it. LAUNCH when you are ready.' },
];

export const TIPS: readonly TutorialStep[] = [
  { id: 'tip-store', scene: 'store', text: 'Take your time, {pilot}. Everything you shoot down pays EXP, and EXP buys ships. Alien Tech is rarer; it buys the specials. I have seen pilots grin at the Hammer for ten minutes.' },
  { id: 'tip-fleet', scene: 'fleet', text: 'Your ships. Tap one to see what it can become. Buy a place at your side and a second one will come when you call.' },
];

export const FIRST_STEP = 'm1';
/** The training range, for pilots who launch without having flown the first mission. */
export const TRAINING_STEP = 'training';
export const DONE = 'done';

export const STEP_IDS: readonly string[] = [...TUTORIAL_STEPS.map((x) => x.id), TRAINING_STEP, DONE];

/** The step after `id` (menu steps -> training -> done). */
export function nextStep(id: string): string {
  const i = STEP_IDS.indexOf(id);
  return STEP_IDS[i + 1] ?? DONE;
}

export const stepById = (id: string): TutorialStep | undefined => TUTORIAL_STEPS.find((x) => x.id === id);

/** The tip for a screen, unless it has been given. */
export const tipFor = (scene: TutorScene, given: readonly string[]): TutorialStep | undefined => TIPS.find((x) => x.scene === scene && !given.includes(x.id));
