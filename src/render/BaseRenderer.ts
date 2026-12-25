/** Shows the home base where the mission has put it, with running lights and a landing glow. */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { Homeward } from '../story/Homeward';
import { smooth } from '../story/pixel/SmoothGrid';
import { STATION, STATION_LIGHTS, drawStation } from '../story/pixel/station';
import { gridTexture } from './pixelTexture';
import { TEX } from './textures';

const KEY = 'story-base';
/** Size in the world; the Falcon is about 86 across. */
const SIZE = 980;
const UNIT = SIZE / STATION;
const DETAIL = 4;

export class BaseRenderer {
  private readonly root: Phaser.GameObjects.Container;
  private readonly lights: Phaser.GameObjects.Image[];
  private clock = 0;

  constructor(scene: Phaser.Scene, private readonly home: Homeward) {
    if (!scene.textures.exists(KEY)) gridTexture(scene, KEY, drawStation(smooth(DETAIL, 0.12)));
    const glow = (x: number, y: number, size: number, color: number): Phaser.GameObjects.Image =>
      scene.add.image((x - STATION / 2) * UNIT, (y - STATION / 2) * UNIT, TEX.glow).setDisplaySize(size, size).setTint(color).setBlendMode(Phaser.BlendModes.ADD);
    this.lights = STATION_LIGHTS.map((l) => glow(l.x, l.y, 60, l.color));
    this.root = scene.add.container(0, 0, [
      glow(STATION / 2, STATION / 2, SIZE * 1.25, 0x1c5a80).setAlpha(0.45),
      scene.add.image(0, 0, KEY).setDisplaySize(SIZE, SIZE),
      glow(STATION / 2, STATION / 2, 190, 0x38c8e8).setAlpha(0.7),
      glow(STATION / 2, 192, 230, 0x38e8ff).setAlpha(0.6),
      ...this.lights,
    ]).setDepth(DEPTH.portals - 1);
  }

  update(dt: number): void {
    this.clock += dt;
    // The docking arm faces whoever comes home.
    this.root.setPosition(this.home.x, this.home.y).setVisible(this.home.distance < 4000).setRotation(this.home.bearing + Math.PI / 2);
    this.lights.forEach((l, i) => l.setAlpha(0.35 + 0.65 * Math.max(0, Math.sin(this.clock * 3 - i * 0.8))));
  }
}
