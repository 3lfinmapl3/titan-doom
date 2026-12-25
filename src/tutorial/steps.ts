/**
 * The recruit tutorial, step by step. Pure data: which screen a step lives on,
 * what the Commander says ({pilot} is the player's name), and what moves it on.
 *
 * - `target`: the button the recruit must press (everything else is blocked).
 *   Pressing it does what the button always does, and moves to the next step.
 * - no target: the Commander's NEXT button moves on.
 * - `fallback`: what to say if the target isn't on screen (e.g. the recruit
 *   already owns a Falcon); NEXT then moves on.
 *
 * Battle lessons (training level and the squad lesson) are in BattleTutor.
 */

export type TutorScene = 'menu' | 'settings' | 'info' | 'store' | 'fleet';

export interface TutorialStep {
  id: string;
  scene: TutorScene;
  text: string;
  target?: string;
  fallback?: string;
}

export const COMMANDER_NAME = 'COMMANDER VANCE';

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'm1', scene: 'menu', text: "{pilot}. I'm Commander Vance. This station is all that stands between the colonies and the swarm. Before you fly for us, you learn the deck. Every screen here matters out there." },
  { id: 'm2', scene: 'menu', target: 'SETTINGS', text: 'Start with your cockpit. Open SETTINGS.' },
  { id: 's1', scene: 'settings', text: 'DIFFICULTY sets how hard the swarm pushes. Adaptive is standard issue: a Threat Director watches how you fly and leans on you harder the better you get.' },
  { id: 's2', scene: 'settings', text: "Kill cam, hit-stop and screen shake are the feel of the fight. Leave them on until you're sure you don't want them. Sound levels are in the middle; your name and service record are on the right." },
  { id: 's3', scene: 'settings', target: 'BACK', text: "That's your cockpit. Back to the deck." },
  { id: 'm3', scene: 'menu', target: 'HOW TO PLAY', text: "HOW TO PLAY is the field manual. When a rule slips your mind mid-campaign, that's where it lives. Open it." },
  { id: 'i1', scene: 'info', target: 'BACK', text: 'Flight, squad, fleet, enemy. Read it properly later; I will cover the essentials now. Back out.' },
  { id: 'm4', scene: 'menu', target: 'STORE', text: 'A pilot needs a ship. Command issues every recruit a Falcon. Go to the STORE and claim yours.' },
  {
    id: 'st1', scene: 'store', target: 'CLAIM FREE',
    text: 'Ships are paid for in EXP: you earn it with every kill and every level you clear. The Falcon is on the house. Claim it.',
    fallback: 'You already have a Falcon on the books. Good. Ships are paid for in EXP, earned with every kill and every level you clear.',
  },
  { id: 'st2', scene: 'store', text: 'The Falcon is an interceptor: quick, thin-skinned, twin cannons that track targets on their own. Its heavy shot, the Hellfire Salvo, looses six homing missiles. Critical hits stagger whatever they strike.' },
  { id: 'st3', scene: 'store', text: 'Every ship carries three tools: a primary gun, a heavy shot you charge by holding FIRE, and a signature trait. Know all three. The swarm has an answer for most of them.' },
  { id: 'st4', scene: 'store', target: 'POWER-UPS', text: 'Check the POWER-UPS rack.' },
  { id: 'st5', scene: 'store', text: 'Power-ups drop in battle, and you can buy them here and pack up to three before a level. Spend them when the fight turns, not before.' },
  { id: 'st6', scene: 'store', target: 'SHIPS', text: 'Back to the SHIPS. Every card there has a SPECIALS locker.' },
  { id: 'st7', scene: 'store', text: 'Each ship has eight specials of its own, bought with Alien Tech, the rarest thing you will bring home. Take four into battle and save them for when you are swamped.' },
  { id: 'st8', scene: 'store', target: 'BACK', text: 'Back to the deck.' },
  { id: 'm5', scene: 'menu', text: 'ENDLESS is a survival run: level after level, no doors in between, until you fall. Your best run is logged. Come back to it once the campaign has hardened you.' },
  { id: 'm6', scene: 'menu', target: 'CAMPAIGN', text: 'CAMPAIGN is where the war is. Go.' },
  { id: 'f1', scene: 'fleet', text: 'Your Fleet. Every ship you own sits on this carousel. The card shows hull, speed and firepower at a glance.' },
  { id: 'f2', scene: 'fleet', text: 'Tap a card to see its upgrade path, Mk II to Mk IV, paid in EXP and Alien Tech. Tap again for a close-up. Wrecked ships must be repaired before they fly.' },
  { id: 'f3', scene: 'fleet', text: 'LINEUP, left: the lead ship you fly and up to four wingmen you can call in mid-battle. Right: your SUPPLY PACK and the ADVISOR. The advisor is usually right.' },
  { id: 'f4', scene: 'fleet', target: 'LAUNCH', text: "One ship, one pilot. Enough for a training run. LAUNCH." },
  // After the training level (BattleTutor sets this step).
  { id: 'f5', scene: 'fleet', text: 'Training complete. When you can afford a second ship, buy it: a wingman changes how you fight, and I will show you how. The campaign is yours, {pilot}. LAUNCH when ready.' },
];

/** Step ids, plus the two battle phases and the end. */
export type TutorialStepId = string;
export const FIRST_STEP = 'm1';
/** Fleet step f4 launches the training level; it finishes by moving to f5. */
export const TRAINING_STEP = 'training';
export const DONE = 'done';

export const STEP_IDS: readonly string[] = [...TUTORIAL_STEPS.map((s) => s.id), TRAINING_STEP, DONE];

/** The step after `id` (f4 -> training -> f5 -> done). */
export function nextStep(id: string): string {
  if (id === 'f4') return TRAINING_STEP;
  if (id === TRAINING_STEP) return 'f5';
  if (id === 'f5') return DONE;
  const i = TUTORIAL_STEPS.findIndex((s) => s.id === id);
  return TUTORIAL_STEPS[i + 1]?.id ?? DONE;
}

export const stepById = (id: string): TutorialStep | undefined => TUTORIAL_STEPS.find((s) => s.id === id);
