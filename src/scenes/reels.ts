/** The films a cutscene can play: the picture at any moment, its length, and the sounds that go with it. */
import Phaser from 'phaser';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { EscapePicture } from '../render/film/EscapePicture';
import { LaunchPicture } from '../render/film/LaunchPicture';
import { PixelTexture, pixelsFrom } from '../render/pixelTexture';
import { TEX } from '../render/textures';
import * as escape from '../story/film/EscapeFilm';
import * as launch from '../story/film/LaunchFilm';
import { BOOM_AT, CHASE_BLAST_AT, CHASE_SECONDS, FAILING, REVEAL_SECONDS, SCENE_HEIGHT, SHOT_EVERY } from '../story/OpeningFilm';
import { OpeningPainter } from '../story/OpeningPainter';
import { LAUNCH_LIGHT } from '../ui/HangarShip';

export interface Cue {
  at: number;
  play: () => void;
}

export interface Reel {
  seconds: number;
  /** In order of time. */
  cues: readonly Cue[];
  /** Ends exactly on the picture the mission starts with. */
  seamless: boolean;
  show(t: number): void;
  destroy(): void;
}

const inOrder = (cues: Cue[]): Cue[] => cues.sort((a, b) => a.at - b.at);

/** The hull failing in small bursts, quicker and quicker, then the big one. */
const bang = (failing: number): Cue[] => [
  ...[0, 0.5, 0.9, 1.2, 1.42].map((s, i) => ({ at: BOOM_AT - failing + 0.15 + s, play: () => sfx.explosion(40 + i * 25) })),
  {
    at: BOOM_AT,
    play: () => {
      music.play('escape');
      sfx.explosion(420);
      sfx.shipDestroyed();
    },
  },
  { at: BOOM_AT + 0.18, play: () => sfx.killCamWhoosh() },
  { at: BOOM_AT + 0.35, play: () => sfx.explosion(200) },
];

const chase = (): void => {
  music.play('chase');
  sfx.shipZoom();
};

/** The opening as one shot over the Titan. */
export function escapeReel(scene: Phaser.Scene): Reel {
  const picture = new EscapePicture(scene);
  const { film } = picture;
  return {
    seconds: film.seconds,
    seamless: true,
    // Written in the film's own time, played when that is on screen.
    cues: inOrder([
      { at: escape.SALVO_AT, play: () => sfx.heavyShot('hellfire') },
      { at: escape.SALVO_AT + 0.2, play: () => sfx.killCamWhoosh() },
      ...bang(escape.FAILING),
      { at: escape.CAUGHT_AT, play: () => sfx.shipSurf() },
      { at: escape.CHASE_AT, play: chase },
      ...film.bolts.filter((b) => !b.flak).map((b) => ({ at: b.from, play: () => sfx.alienShot('laser') })),
      ...film.bursts.filter((b) => b.from > escape.CHASE_AT && b.radius > 90).map((b) => ({ at: b.from, play: () => sfx.explosion(b.radius * 1.6) })),
    ].map((c) => ({ ...c, at: film.shownAt(c.at) }))),
    show: (t) => picture.show(t),
    destroy: () => picture.destroy(),
  };
}

/** Out of the bay, through the hollow wreck, and into mission 2. */
export function launchReel(scene: Phaser.Scene): Reel {
  const picture = new LaunchPicture(scene, TEX.ship('falcon'), Phaser.Display.Color.GetColor(...LAUNCH_LIGHT));
  return {
    seconds: launch.LAUNCH_SECONDS,
    seamless: true,
    cues: inOrder([
      { at: 0.05, play: () => sfx.shipZoom() },
      { at: 0.1, play: () => sfx.launchPass(0.8) },
      { at: launch.EDGE_AT - 0.2, play: () => music.play('yard') },
      { at: launch.EDGE_AT + 0.5, play: () => sfx.flyby() },
      { at: launch.DIVE_AT - 0.25, play: () => sfx.killCamWhoosh() },
      { at: launch.DIVE_AT + 0.4, play: () => sfx.groan() },
      { at: launch.DIVE_AT + 1.6, play: () => sfx.debrisPast() },
      ...picture.film.shorts.map((s) => ({ at: s.from + 0.45, play: () => sfx.cableCut() })),
      { at: launch.SQUEEZE_AT - 0.35, play: () => sfx.flyby() },
      { at: launch.SQUEEZE_AT, play: () => sfx.groan(0.8) },
      { at: launch.OUT_AT - 0.1, play: () => sfx.shipSurf() },
    ]),
    show: (t) => picture.show(t),
    destroy: () => picture.destroy(),
  };
}

/** The first version of the opening, in pixels: 270 lines tall, as wide as the device needs. */
export function pixelReel(scene: Phaser.Scene): Reel {
  const { width, height } = scene.scale;
  const w = Math.ceil((SCENE_HEIGHT * width) / height);
  const skyHeight = 310;
  // Wider than the screen, so the scene can pan across it.
  const skyWidth = Math.max(w + 60, Math.round(skyHeight * (2986 / 944)));
  const painter = new OpeningPainter({
    sky: pixelsFrom(scene, TEX.battleBg(0), { width: skyWidth, height: skyHeight, levels: 24, dither: 0.45, brightness: 1.5, floor: 11 }),
    falcon: pixelsFrom(scene, TEX.ship('falcon'), { width: 64, height: 64, levels: 7, dither: 0.8, brightness: 1.3 }),
  }, w);
  const screen = new PixelTexture(scene, 'story-scene', w, SCENE_HEIGHT);
  const image = scene.add.image(0, 0, screen.key).setOrigin(0).setDisplaySize(width, height).setDepth(-1);
  return {
    seconds: REVEAL_SECONDS + CHASE_SECONDS,
    seamless: false,
    cues: inOrder([
      ...bang(FAILING),
      { at: BOOM_AT + 2.5, play: () => sfx.shipSurf() },
      { at: REVEAL_SECONDS, play: chase },
      ...Array.from({ length: Math.floor(CHASE_BLAST_AT / SHOT_EVERY) }, (_, i) => ({ at: REVEAL_SECONDS + (i + 1) * SHOT_EVERY, play: () => sfx.alienShot('laser') })),
      { at: REVEAL_SECONDS + CHASE_BLAST_AT, play: () => sfx.explosion(420) },
    ]),
    show: (t) => screen.show(t < REVEAL_SECONDS ? painter.reveal(t) : painter.chase(t - REVEAL_SECONDS)),
    destroy: () => image.destroy(),
  };
}
