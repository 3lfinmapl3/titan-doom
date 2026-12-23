/**
 * Rank orders (Fleet): the pilot's medal, the standards their recent flying is
 * held to, and the three tasks for the next promotion. Tap outside to close.
 */
import type Phaser from 'phaser';
import { COLORS } from '../config/display';
import { FORM_WINDOW, RANK_COUNT } from '../config/ranks';
import { TEX } from '../render/textures';
import { rankInfo, requirements, taskStatus, type RankRecord } from '../sim/director/rank';
import { makeMedal } from './Medal';
import { HoloButton, holoCollapse, holoOpen } from './holo';
import { text } from './screen';

const W = 1500;
const H = 940;
/** Centre of the left column, clear of the frame's painted brackets. */
const LEFT = -420;

export function showRankOrders(scene: Phaser.Scene, r: RankRecord): void {
  const { width, height } = scene.scale;
  const k = Math.min(1, (width - 60) / W, (height - 60) / H);
  const dim = scene.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x02040a, 0.7).setInteractive().setDepth(690).setAlpha(0);
  const back = scene.add.rectangle(0, 0, W * 0.93, H * 0.9, 0x04141c, 0.88).setInteractive();
  const frame = scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(W, H).setAlpha(0.9);
  const rank = rankInfo(r.index);
  const top = r.index >= RANK_COUNT - 1;
  const parts: Phaser.GameObjects.GameObject[] = [back, frame];
  const t = (x: number, y: number, s: string, size: number, color: string = COLORS.uiText) => {
    const o = text(scene, x, y, s, size, color).setOrigin(0, 0.5);
    parts.push(o);
    return o;
  };

  // Left: who you are.
  parts.push(makeMedal(scene, r.index, 330).setPosition(LEFT, -110));
  t(LEFT, 95, rank.label.toUpperCase(), 27, COLORS.warn).setOrigin(0.5);
  t(LEFT, 140, top ? 'HIGHEST RANK' : `NEXT: ${rankInfo(r.index + 1).label.toUpperCase()}`, 19, COLORS.uiDim).setOrigin(0.5);
  const state = r.review > 0
    ? { s: `UNDER REVIEW: ${r.review} level${r.review === 1 ? '' : 's'} to recover, or this rank is lost.`, c: COLORS.warn }
    : r.protect > 0 && r.index > 0
      ? { s: `New rank: safe from demotion for ${r.protect} more level${r.protect === 1 ? '' : 's'}.`, c: COLORS.comm }
      : { s: `Only your last ${FORM_WINDOW} campaign levels count. Learner and Endless do not.`, c: COLORS.uiDim };
  t(LEFT, 192, state.s, 17, state.c).setOrigin(0.5).setAlign('center').setWordWrapWidth(330);

  // Right: what the next step takes.
  const x = -225;
  const right = 590;
  const g = scene.add.graphics();
  parts.push(g);
  let y = -312;
  t(x, y, 'STANDARDS', 26, '#9fe8ff');
  t(310, y, 'YOU', 17, COLORS.uiDim).setOrigin(1, 0.5);
  t(right, y, 'NEEDED', 17, COLORS.uiDim).setOrigin(1, 0.5);
  g.lineStyle(1, 0x4fd8ff, 0.4).lineBetween(x, y + 24, right, y + 24);
  y += 50;
  const reqs = requirements(r);
  if (reqs.length === 0) t(x, y, 'You hold the highest rank. Keep it.', 20);
  for (const q of reqs) {
    const color = q.met ? COLORS.comm : COLORS.uiText;
    t(x, y, `${q.met ? '●' : '○'}  ${q.label}`, 19, color);
    t(310, y, q.value, 19, color).setOrigin(1, 0.5);
    t(right, y, q.need, 19, COLORS.uiDim).setOrigin(1, 0.5);
    y += 37;
  }
  y += 22;
  t(x, y, 'ORDERS', 26, '#9fe8ff');
  g.lineStyle(1, 0x4fd8ff, 0.4).lineBetween(x, y + 24, right, y + 24);
  y += 54;
  const tasks = taskStatus(r);
  if (tasks.length === 0) t(x, y, top ? 'No further orders.' : 'Your first orders arrive with your first rank.', 20, COLORS.uiDim);
  for (const task of tasks) {
    const color = task.done ? COLORS.comm : COLORS.uiText;
    t(x, y, `${task.done ? '●' : '○'}  ${task.text}`, 19, color);
    t(right, y, `${task.progress} / ${task.target}`, 19, color).setOrigin(1, 0.5);
    g.fillStyle(0x000000, 0.6).fillRect(x + 30, y + 17, right - x - 30, 6);
    g.fillStyle(task.done ? 0x3dffc5 : 0xffc21a, 0.95).fillRect(x + 30, y + 17, ((right - x - 30) * task.progress) / task.target, 6);
    y += 52;
  }

  const root = scene.add.container(width / 2, height / 2, parts).setScale(k).setDepth(700);
  const close = () => {
    scene.tweens.add({ targets: dim.disableInteractive(), alpha: 0, duration: 380, onComplete: () => dim.destroy() });
    holoCollapse(scene, root, () => root.destroy());
  };
  root.add(new HoloButton(scene, LEFT, 284, 'CLOSE', close, { width: 260, height: 60, fontSize: 24 }));
  dim.on('pointerup', close);
  scene.tweens.add({ targets: dim, alpha: 1, duration: 220 });
  holoOpen(scene, root);
}
