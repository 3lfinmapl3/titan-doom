/**
 * Screen and layering constants.
 *
 * The game is laid out on a 1080-unit-tall landscape canvas. Width follows the
 * device: 1920 on 16:9, about 2400 on 20:9 phones. Phaser's EXPAND scale mode
 * keeps the 1920x1080 safe area visible and adds the extra width at the sides,
 * so there are never black bars.
 */
export const BASE_WIDTH = 1920;
export const BASE_HEIGHT = 1080;

export const FONT = 'Audiowide';

/** Draw order inside the battle scene (higher = in front). */
export const DEPTH = {
  background: -100,
  stars: -90,
  portals: 5,
  pools: 8,
  aliens: 10,
  ships: 20,
  projectiles: 30,
  effects: 40,
} as const;

/** Draw order inside the HUD scene. */
export const HUD_DEPTH = {
  pointers: 10,
  panels: 20,
  controls: 30,
  overlay: 50,
} as const;

export const COLORS = {
  hostile: 0xff3b4f,
  hullGood: 0x5cff8a,
  hullLow: 0xff4d4d,
  uiText: '#d8ecff',
  uiDim: '#7f9bbd',
  comm: '#7dffb0',
  warn: '#ffcf3c',
} as const;
