/** The name of a slow-motion moment (render/KillMoments.ts) between two black bars, so the player knows what they are looking at. */
import type Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';

/** A tap this soon after it starts belonged to the fight. */
const GRACE = 350;

export class MomentTitle {
  private root: Phaser.GameObjects.Container | null = null;
  private since = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly depth: number) {}

  show(title: string, note: string, seconds: number): void {
    this.root?.destroy();
    const { scene } = this;
    const { width, height } = scene.scale;
    const bar = height * 0.105;
    const top = scene.add.rectangle(0, -bar, width, bar, 0x000000).setOrigin(0);
    const low = scene.add.rectangle(0, height, width, bar, 0x000000).setOrigin(0);
    const name = scene.add.text(width / 2, height - bar / 2, title, { fontFamily: FONT, fontSize: '58px', color: COLORS.warn }).setOrigin(0.5).setAlpha(0);
    const sub = scene.add.text(width / 2 + name.width / 2 + 34, height - bar / 2 + 8, note, { fontFamily: FONT, fontSize: '24px', color: COLORS.uiText }).setOrigin(0, 0.5).setAlpha(0);
    const hint = scene.add.text(width - 40, bar / 2, 'TAP TO SKIP', { fontFamily: FONT, fontSize: '18px', color: COLORS.uiDim }).setOrigin(1, 0.5).setAlpha(0);
    this.root = scene.add.container(0, 0, [top, low, name, sub, hint]).setDepth(this.depth);
    this.since = scene.time.now;
    scene.tweens.add({ targets: top, y: 0, duration: 220, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: low, y: height - bar, duration: 220, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: name, alpha: 1, scale: { from: 1.5, to: 1 }, duration: 260, delay: 120, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: [sub, hint], alpha: 1, duration: 260, delay: 300 });
    const { root } = this;
    scene.time.delayedCall(seconds * 1000, () => this.root === root && this.hide());
  }

  /** Whether a tap now means "skip". */
  get skippable(): boolean {
    return this.root !== null && this.scene.time.now - this.since > GRACE;
  }

  hide(): void {
    const { root } = this;
    this.root = null;
    if (root) this.scene.tweens.add({ targets: root, alpha: 0, duration: 200, onComplete: () => root.destroy() });
  }
}
