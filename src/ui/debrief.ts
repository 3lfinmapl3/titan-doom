/** The debrief after a story mission, won or lost, on the same console as after any level. */
import type Phaser from 'phaser';
import { launch } from '../audio/sounds';
import { COLORS } from '../config/display';
import type { Profile } from '../platform/profile';
import { TEX } from '../render/textures';
import type { World } from '../sim/World';
import { ACTS } from '../story/acts';
import { MISSIONS } from '../story/missions';
import { ConsoleDisplay } from './ConsoleDisplay';
import { fillResults, type Row } from './LevelResults';

/** What a mission gives besides EXP, and the picture that stands for it. */
const GIFTS: readonly { rows: Row[]; picture: string; head: string; profile?: readonly (readonly [string, string])[] }[] = [
  { rows: [['SHIP', 'FALCON', COLORS.comm], ['MEDAL', 'THE ESCAPE', COLORS.comm]], picture: TEX.medal(0), head: 'FIRST MEDAL' },
  { rows: [['CREW', 'ONYX BARROW', COLORS.comm]], picture: TEX.portrait('barrow'), head: 'NEW FRIEND', profile: [
    ['NAME', 'ONYX BARROW'],
    ['POST', 'CHIEF MECHANIC. EVERY SHIP OF THE SQUAD GOES THROUGH THESE HANDS.'],
    ['SHIP', 'THE HAMMER (HALF OF HER IS IN YOUR WING)'],
    ['LEVEL', '42'],
    ['EXPERIENCE', '1,306 SHIPS REPAIRED. 9 MISSIONS FLOWN.'],
    ['KNOWN FOR', 'SOUP. LONG BILLS.'],
  ] },
  { rows: [['LANE', 'OPEN', COLORS.comm]], picture: TEX.trophyWrecker, head: 'NEW ENTRY', profile: [
    ['NAME', 'THE WRECKERS'],
    ['ORIGIN', "UNKNOWN (ASK BARROW. BETTER DON'T.)"],
    ['NUMBER', 'ELEVEN. OFFICIALLY.'],
    ['LAW', 'FINDERS KEEPERS'],
    ['KNOWN FOR', '"TWO ARM BETTER."'],
  ] },
];

/** `paid` is null when it has been flown before. */
export function showDebrief(scene: Phaser.Scene, depth: number, o: { world: World; profile: Profile; index: number; paid: { exp: number } | null; onDone: () => void }): void {
  const mission = MISSIONS[o.index]!;
  const gift = GIFTS[o.index]!;
  const rewards: Row[] = o.paid ? [['EXP', `+${o.paid.exp}`, COLORS.comm], ...gift.rows] : [['FLOWN AGAIN', 'FOR THE LOVE OF IT']];
  const screen = new ConsoleDisplay(scene, depth);
  fillResults(scene, screen, o.world, o.profile, {
    title: `ACT ${ACTS[0]!.number}  ·  ${mission.name}`, good: true, stars: null,
    story: { rewards, medal: gift.picture, head: gift.head, line: mission.line, profile: gift.profile },
    buttons: [{
      label: 'CONTINUE', accent: 0xffc21a, primary: true,
      onClick: () => {
        scene.input.enabled = false;
        o.onDone();
      },
    }],
  });
  screen.boot();
}

/** Where the next try at mission 3 begins (story/Violet.ts, PART). */
const VIOLET_PARTS = ['THE FIRST WAVE', 'AFTER THE MAKER', 'THE BIG ONE'] as const;

/** The figures of a flight that was called off. Returns what switches the screen on. */
export function showDefeat(scene: Phaser.Scene, depth: number, o: { world: World; profile: Profile; index: number; part: number; onRetry: () => void; onLeave: () => void }): () => void {
  const screen = new ConsoleDisplay(scene, depth, 0xd6483f);
  fillResults(scene, screen, o.world, o.profile, {
    title: 'MISSION FAILED', good: false, stars: null,
    story: {
      ...(o.index === 2
        ? { rewards: [['FROM', VIOLET_PARTS[o.part] ?? VIOLET_PARTS[0]!, COLORS.comm], ['THE LANE', 'STILL CLOSED', COLORS.warn]], line: 'I welded the door back on. Twice. Let\'s go.' }
        : { rewards: [['FROM', "BARROW'S MACHINES", COLORS.comm], ['THE BILL', 'STILL OPEN', COLORS.warn]], line: 'The rings and the practice are done. Only the machines are left.' }),
      medal: TEX.portrait('barrow'), head: 'ONCE MORE',
    },
    buttons: [
      { label: 'HANGAR', accent: 0x44556a, onClick: o.onLeave },
      { label: 'RETRY', accent: 0xffc21a, primary: true, sound: launch, onClick: o.onRetry },
    ],
  });
  return () => screen.boot();
}
