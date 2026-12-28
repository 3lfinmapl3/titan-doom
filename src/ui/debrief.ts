/** The debrief after a story mission, on the same console as after any level. */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import type { Profile } from '../platform/profile';
import { TEX } from '../render/textures';
import type { World } from '../sim/World';
import { ACTS } from '../story/acts';
import { MISSIONS } from '../story/missions';
import { ConsoleDisplay } from './ConsoleDisplay';
import { fillResults, type Row } from './LevelResults';

/** What a mission gives besides EXP, and the picture that stands for it. */
const GIFTS: readonly { rows: Row[]; picture: string; head: string }[] = [
  { rows: [['SHIP', 'FALCON', COLORS.comm], ['MEDAL', 'THE ESCAPE', COLORS.comm]], picture: TEX.medal(0), head: 'FIRST MEDAL' },
  { rows: [['CREW', 'ONYX BARROW', COLORS.comm]], picture: TEX.portrait('barrow'), head: 'NEW FRIEND' },
];

/** `paid` is null when it has been flown before. */
export function showDebrief(scene: Phaser.Scene, depth: number, o: { world: World; profile: Profile; index: number; paid: { exp: number } | null; onDone: () => void }): void {
  const mission = MISSIONS[o.index]!;
  const gift = GIFTS[o.index]!;
  const rewards: Row[] = o.paid ? [['EXP', `+${o.paid.exp}`, COLORS.comm], ...gift.rows] : [['FLOWN AGAIN', 'FOR THE LOVE OF IT']];
  const screen = new ConsoleDisplay(scene, depth);
  fillResults(scene, screen, o.world, o.profile, {
    title: `ACT ${ACTS[0]!.number}  ·  ${mission.name}`, good: true, stars: null,
    story: { rewards, medal: gift.picture, head: gift.head, line: mission.line },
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
