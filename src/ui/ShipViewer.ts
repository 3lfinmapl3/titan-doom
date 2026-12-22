/**
 * Close-up view of a ship: the art fills most of the screen, gently bobbing
 * under a hangar spotlight, with its name, class and tier. Tap to close.
 */
import Phaser from 'phaser';
import { COLORS, FONT } from '../config/display';
import { TIER_NAMES } from '../config/economy';
import { SHIPS, type ShipId } from '../config/ships';
import { TEX } from '../render/textures';

export function showShipViewer(scene: Phaser.Scene, type: ShipId, tier: number, name: string, onClose?: () => void): void {
  const { width, height } = scene.scale;
  const def = SHIPS[type];
  const size = Math.min(height * 0.78, width * 0.5);
  const dim = scene.add.rectangle(width / 2, height / 2, width, height, 0x01030a, 0.9).setInteractive();
  const glow = scene.add.image(width * 0.4, height / 2, TEX.glow).setTint(def.color).setAlpha(0.35).setDisplaySize(size * 1.5, size * 1.5);
  const ship = scene.add.image(width * 0.4, height / 2, TEX.ship(type, tier)).setDisplaySize(size, size).setAlpha(0);
  const hex = `#${def.color.toString(16).padStart(6, '0')}`;
  const style = (px: number, color: string) => ({ fontFamily: FONT, fontSize: `${px}px`, color });
  const x = width * 0.66;
  const info = [
    scene.add.text(x, height * 0.3, name, style(64, hex)),
    scene.add.text(x, height * 0.3 + 86, `${def.name.toUpperCase()}  ·  ${def.role.toUpperCase()}`, style(26, COLORS.uiDim)),
    scene.add.text(x, height * 0.3 + 130, `${TIER_NAMES[tier] ?? ''}  ${'★'.repeat(tier + 1)}`, style(30, COLORS.warn)),
    scene.add.text(x, height * 0.3 + 190, `HEAVY: ${def.heavy.name.toUpperCase()}`, style(24, COLORS.uiText)),
    scene.add.text(x, height * 0.3 + 230, def.signature, style(20, COLORS.uiDim)).setWordWrapWidth(width * 0.3),
    scene.add.text(width / 2, height - 60, 'TAP TO CLOSE', style(22, COLORS.uiDim)).setOrigin(0.5),
  ];
  const all: Phaser.GameObjects.GameObject[] = [dim, glow, ship, ...info];
  all.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(800));
  scene.tweens.add({ targets: ship, alpha: 1, duration: 300 });
  scene.tweens.add({ targets: ship, y: height / 2 - 14, angle: { from: -2, to: 2 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.tweens.add({ targets: glow, alpha: { from: 0.25, to: 0.45 }, duration: 1500, yoyo: true, repeat: -1 });
  dim.once('pointerup', () => {
    scene.tweens.killTweensOf([ship, glow]);
    all.forEach((o) => o.destroy());
    onClose?.();
  });
}
