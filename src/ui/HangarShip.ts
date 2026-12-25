/**
 * The pilot's ship on the hangar floor, engines idling, nose to the open bay,
 * and the pilot beside it in the suit of their rank.
 * `launch` lights the engines and sends it out; the screen goes white-blue as
 * it leaves, and the battle opens out of that light.
 */
import Phaser from 'phaser';
import type { ShipId } from '../config/ships';
import { TEX } from '../render/textures';

const SIZE = 500;
/** Ships are painted from above; squashed, they lie on the floor. */
const TILT = 0.62;
export const LAUNCH_LIGHT = [205, 232, 255] as const;
const FLIGHT_MS = 950;

/** The pilot beside the ship: height, and where the boots are from the middle of the ship. */
const PILOT = { height: 330, x: -330, y: 205 } as const;
/** Which suit a rank tier wears (config/ranks.ts): patched together, issued, decorated. */
export const suitOf = (tier: number): number => (tier < 2 ? 1 : tier < 5 ? 2 : 3);

export class HangarShip {
  private readonly root: Phaser.GameObjects.Container;
  private readonly flames: Phaser.GameObjects.Image[];
  private readonly pilot: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly stance: number;
  private thrust = 0;
  private gone = false;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, ship: ShipId, tier: number, color: number, rankTier: number) {
    const shadow = scene.add.image(0, 46, TEX.glow).setTint(0x000000).setDisplaySize(SIZE * 1.15, SIZE * 0.42).setAlpha(0.75);
    const pool = scene.add.image(0, 60, TEX.glow).setTint(color).setDisplaySize(SIZE * 1.3, SIZE * 0.4).setAlpha(0.16).setBlendMode(Phaser.BlendModes.ADD);
    this.flames = [-1, 1].map((side) => scene.add.image(side * SIZE * 0.05, SIZE * TILT * 0.42, TEX.glow).setTint(0x7fdcff).setBlendMode(Phaser.BlendModes.ADD));
    const body = scene.add.image(0, 0, TEX.ship(ship, tier)).setDisplaySize(SIZE, SIZE * TILT);
    this.root = scene.add.container(x, y, [shadow, pool, ...this.flames, body]);

    this.body = scene.add.image(0, 0, TEX.suit(suitOf(rankTier))).setOrigin(0.5, 1);
    this.stance = PILOT.height / this.body.height;
    this.body.setScale(this.stance);
    const feet = scene.add.image(0, -8, TEX.glow).setTint(0x000000).setDisplaySize(this.body.displayWidth * 2, 90).setAlpha(0.85);
    // The light of the bay behind them, so a dark suit stands out from a dark hangar.
    const bay = scene.add.image(0, -PILOT.height * 0.58, TEX.glow).setTint(0x9a6cff).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(PILOT.height * 1.05, PILOT.height * 1.25).setAlpha(0.42);
    this.pilot = scene.add.container(x + PILOT.x, y + PILOT.y, [feet, bay, this.body]);
  }

  update(time: number): void {
    const t = time / 1000;
    if (!this.gone) this.root.y += Math.sin(t * 1.6) * 0.06;
    // Breathing.
    this.body.setScale(this.stance, this.stance * (1 + Math.sin(t * 1.5) * 0.004));
    const flicker = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17);
    for (const f of this.flames) f.setDisplaySize((46 + this.thrust * 90) * flicker, (58 + this.thrust * 330) * flicker).setAlpha(0.55 + this.thrust * 0.45);
  }

  launch(done: () => void): void {
    this.gone = true;
    const { scene } = this;
    scene.cameras.main.shake(FLIGHT_MS, 0.0035);
    // Aboard.
    scene.tweens.add({ targets: this.pilot, alpha: 0, x: this.pilot.x + 120, duration: 180, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: this, thrust: 1, duration: 260, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: this.root, y: scene.scale.height * 0.36, scale: 0.07, duration: FLIGHT_MS, delay: 160, ease: 'Cubic.easeIn' });
    scene.time.delayedCall(FLIGHT_MS - 220, () => flyOut(scene, done));
  }
}

/** The light a launch ends in. The battle fades in from the same colour. */
export function flyOut(scene: Phaser.Scene, done: () => void): void {
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, done);
  scene.cameras.main.fadeOut(360, ...LAUNCH_LIGHT);
}
