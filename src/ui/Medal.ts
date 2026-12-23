/**
 * A pilot's rank medal: the tier's painted medal with one to three pips for
 * the division (III = one pip, I = three). Unranked pilots get a "?" badge.
 */
import type Phaser from 'phaser';
import { FONT } from '../config/display';
import { TEX } from '../render/textures';
import { rankInfo } from '../sim/director/rank';

const PIP = 0xffd76a;

export interface MedalOptions {
  /** Dull, cracked version for a demotion. */
  broken?: boolean;
}

/** Container centred on the medal, `size` pixels tall. */
export function makeMedal(scene: Phaser.Scene, rankIndex: number, size: number, opts: MedalOptions = {}): Phaser.GameObjects.Container {
  const rank = rankInfo(rankIndex);
  const g = scene.add.graphics();
  if (rank.tier < 0) {
    const r = size * 0.4;
    g.fillStyle(0x0b1a22, 0.9).fillCircle(0, 0, r);
    g.lineStyle(Math.max(2, size * 0.025), 0x5f8297, 0.9).strokeCircle(0, 0, r);
    g.lineStyle(1, 0x5f8297, 0.5).strokeCircle(0, 0, r * 0.82);
    const mark = scene.add.text(0, 0, '?', { fontFamily: FONT, fontSize: `${Math.round(size * 0.48)}px`, color: '#8fb4c9' }).setOrigin(0.5);
    return scene.add.container(0, 0, [g, mark]);
  }

  const art = scene.add.image(0, -size * 0.05, TEX.medal(rank.tier)).setDisplaySize(size * 0.9, size * 0.9);
  if (opts.broken) {
    art.setTint(0x7a5a5a);
    crack(g, size);
  }
  const pips = (rank.index % 3) + 1;
  for (let i = 0; i < pips; i++) {
    const x = (i - (pips - 1) / 2) * size * 0.11;
    const y = size * 0.455;
    const r = size * 0.038;
    g.fillStyle(opts.broken ? 0x8a5a4a : PIP, 1).fillPoints([{ x, y: y - r }, { x: x + r, y }, { x, y: y + r }, { x: x - r, y }] as Phaser.Math.Vector2[], true);
  }
  return scene.add.container(0, 0, [art, g]);
}

/** Two jagged fractures across the medal. */
function crack(g: Phaser.GameObjects.Graphics, size: number): void {
  const lines = [
    [[-0.05, -0.2], [0.02, -0.1], [-0.05, 0], [0.05, 0.1], [-0.02, 0.2], [0.03, 0.33]],
    [[-0.05, 0], [-0.15, 0.03], [-0.22, -0.02]],
    [[0.05, 0.1], [0.14, 0.06], [0.2, 0.12]],
  ];
  for (const [width, color] of [[size * 0.022, 0x050202], [size * 0.006, 0xff5a4a]] as const) {
    g.lineStyle(width, color, 0.95);
    for (const l of lines) {
      g.beginPath();
      l.forEach(([x, y], i) => (i === 0 ? g.moveTo(x! * size, y! * size) : g.lineTo(x! * size, y! * size)));
      g.strokePath();
    }
  }
}
