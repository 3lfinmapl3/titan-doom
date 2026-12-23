/**
 * Close-up view of a ship: the art fills most of the screen under a steady
 * light, with its name, class and tier. The ship holds still; one slow band of
 * light passes over the hull as it appears. Tap to close.
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import { TIER_NAMES } from '../config/economy';
import { SHIPS, type ShipId } from '../config/ships';
import { shipZoom } from '../audio/sounds';
import { TEX } from '../render/textures';

/** Nested bright strips, widest and faintest first, so the light has soft edges. */
const SWEEP = [{ width: 0.2, alpha: 0.05 }, { width: 0.13, alpha: 0.07 }, { width: 0.06, alpha: 0.1 }];

export function showShipViewer(scene: Phaser.Scene, type: ShipId, tier: number, name: string, onClose?: () => void): void {
  shipZoom();
  const { width, height } = scene.scale;
  const def = SHIPS[type];
  const size = Math.min(height * 0.78, width * 0.5);
  const cx = width * 0.36;
  const key = TEX.ship(type, tier);
  const dim = scene.add.rectangle(width / 2, height / 2, width, height, 0x01030a, 0.94).setInteractive();
  const glow = scene.add.image(cx, height / 2, TEX.glow).setTint(def.color).setAlpha(0).setDisplaySize(size * 1.5, size * 1.5);
  const ship = scene.add.image(cx, height / 2, key).setDisplaySize(size, size).setAlpha(0);
  const strips = SWEEP.map((s) => scene.add.image(cx, height / 2, key).setDisplaySize(size, size)
    .setTint(0xffffff).setTintMode(Phaser.TintModes.FILL).setBlendMode(Phaser.BlendModes.ADD).setAlpha(s.alpha).setVisible(false));

  const hex = `#${def.color.toString(16).padStart(6, '0')}`;
  const style = (px: number, color: string) => ({ fontFamily: FONT, fontSize: `${px}px`, color });
  const x = width * 0.66;
  const y = height * 0.3;
  const rule = scene.add.rectangle(x, y + 82, 0, 2, def.color, 0.8).setOrigin(0, 0.5);
  const info = [
    scene.add.text(x, y, name, style(60, hex)),
    scene.add.text(x, y + 100, `${def.name.toUpperCase()}  ·  ${def.role.toUpperCase()}`, style(24, COLORS.uiDim)),
    scene.add.text(x, y + 144, `${TIER_NAMES[tier] ?? ''}  ${'★'.repeat(tier + 1)}`, style(28, COLORS.warn)),
    scene.add.text(x, y + 204, `HEAVY: ${def.heavy.name.toUpperCase()}`, style(24, COLORS.uiText)),
    scene.add.text(x, y + 246, def.signature, style(20, COLORS.uiDim)).setWordWrapWidth(width * 0.3),
  ].map((t) => t.setAlpha(0));
  const close = scene.add.text(width / 2, height - 60, 'TAP TO CLOSE', style(20, COLORS.uiDim)).setOrigin(0.5);
  const all: Phaser.GameObjects.GameObject[] = [dim, glow, ship, ...strips, rule, ...info, close];
  all.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(800));

  scene.tweens.add({ targets: ship, alpha: 1, duration: 550, ease: 'Sine.easeOut' });
  scene.tweens.add({ targets: glow, alpha: 0.28, duration: 900, ease: 'Sine.easeOut' });
  scene.tweens.add({ targets: rule, width: width * 0.28, duration: 700, delay: 200, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: info, alpha: 1, duration: 450, delay: scene.tweens.stagger(90, { start: 250 }) });
  const light = scene.tweens.addCounter({
    from: -0.2, to: 1.2, duration: 1900, delay: 600, ease: 'Sine.easeInOut',
    onUpdate: (t) => {
      const at = t.getValue() ?? 0;
      strips.forEach((img, i) => {
        const w = SWEEP[i]!.width;
        const x0 = Phaser.Math.Clamp(at - w / 2, 0, 1);
        const x1 = Phaser.Math.Clamp(at + w / 2, 0, 1);
        img.setVisible(x1 > x0).setCrop(x0 * img.width, 0, (x1 - x0) * img.width, img.height);
      });
    },
    onComplete: () => strips.forEach((s) => s.setVisible(false)),
  });
  dim.once('pointerup', () => {
    light.stop();
    scene.tweens.killTweensOf([ship, glow, rule, ...info]);
    all.forEach((o) => o.destroy());
    onClose?.();
  });
}
