/**
 * Asset keys and procedurally generated textures (glows, rings, stars,
 * mirrored backgrounds), created once at boot.
 */
import Phaser from 'phaser';
import type { AlienId } from '../config/aliens';
import type { ShipId } from '../config/ships';

export const TEX = {
  glow: 'fx-glow',
  spark: 'fx-spark',
  ring: 'fx-ring',
  streak: 'fx-streak',
  stars: 'fx-stars',
  starsFar: 'fx-stars-far',
  tech: 'item-tech',
  capsule: 'item-capsule',
  bg: (i: number) => `bg-${i}`,
  bgTile: (i: number) => `bg-tile-${i}`,
  ship: (id: ShipId, tier = 0) => `ship-${id}-${tier}`,
  alien: (id: AlienId) => `alien-${id}`,
} as const;

export const BACKGROUNDS = ['background_darknavy_purple', 'background_darknavy_threatening_grey', 'background_darknavy_red_orange'];

const ALIEN_FILE: Partial<Record<AlienId, string>> = { spawn: 'spawnling' };

export function preloadAssets(scene: Phaser.Scene, ships: readonly ShipId[], aliens: readonly AlienId[]): void {
  for (const id of ships) {
    for (let t = 0; t < 4; t++) scene.load.image(TEX.ship(id, t), `assets/ship_${id}_t${t}.png`);
  }
  for (const id of aliens) scene.load.image(TEX.alien(id), `assets/alien_${ALIEN_FILE[id] ?? id}.png`);
  BACKGROUNDS.forEach((name, i) => scene.load.image(TEX.bg(i), `assets/${name}.jpg`));
  scene.load.image(TEX.tech, 'assets/item_alien_tech.png');
  scene.load.image(TEX.capsule, 'assets/item_powerup_capsule.png');
}

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  paint(tex.getContext());
  tex.refresh();
}

export function generateTextures(scene: Phaser.Scene): void {
  canvasTexture(scene, TEX.glow, 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  canvasTexture(scene, TEX.spark, 16, 16, (ctx) => {
    const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
  });

  canvasTexture(scene, TEX.ring, 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Horizontal streak: bright core, soft ends. Used for bolts, rails and lasers.
  canvasTexture(scene, TEX.streak, 64, 16, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(32, 8, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  starTexture(scene, TEX.stars, 512, 90, 1.6, 2.6);
  starTexture(scene, TEX.starsFar, 512, 160, 0.6, 1.4);

  BACKGROUNDS.forEach((_, i) => mirroredTile(scene, TEX.bg(i), TEX.bgTile(i)));
}

function starTexture(scene: Phaser.Scene, key: string, size: number, count: number, rMin: number, rMax: number): void {
  // Deterministic layout so the sky looks the same every run.
  let seed = key.length * 9301;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  canvasTexture(scene, key, size, size, (ctx) => {
    for (let i = 0; i < count; i++) {
      const r = rMin + rand() * (rMax - rMin);
      ctx.fillStyle = `rgba(${200 + rand() * 55 | 0},${210 + rand() * 45 | 0},255,${0.35 + rand() * 0.6})`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * Builds a 2x2 mirrored copy of a background image so it tiles seamlessly in
 * every direction (the source art isn't designed to tile).
 */
function mirroredTile(scene: Phaser.Scene, srcKey: string, key: string): void {
  if (!scene.textures.exists(srcKey)) return;
  const src = scene.textures.get(srcKey).getSourceImage() as HTMLImageElement;
  const w = src.width;
  const h = src.height;
  canvasTexture(scene, key, w * 2, h * 2, (ctx) => {
    ctx.drawImage(src, 0, 0);
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(src, -w * 2, 0);
    ctx.restore();
    ctx.save();
    ctx.scale(1, -1);
    ctx.drawImage(src, 0, -h * 2);
    ctx.restore();
    ctx.save();
    ctx.scale(-1, -1);
    ctx.drawImage(src, -w * 2, -h * 2);
    ctx.restore();
  });
}
