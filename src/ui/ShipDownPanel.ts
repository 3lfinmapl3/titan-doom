/**
 * SHIP DOWN: the holographic window that opens when the player's ship is lost.
 *
 * First a small window: revive (free, or for Alien Tech), take a companion
 * ship, or abort. Choosing the companion ship grows the same window into a
 * scrolling list of wingmen; pick one, then press LEAD.
 *
 * It only shows choices and calls the World's command methods.
 */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { COLORS } from '../config/display';
import { MAX_TIER, TIER_NAMES } from '../config/economy';
import { reviveCost } from '../config/squad';
import { TEX } from '../render/textures';
import type { Ship } from '../sim/types';
import type { World } from '../sim/World';
import { MetalButton } from './MetalButton';
import { text } from './screen';

const SMALL = { w: 940, h: 600 };
const BIG = { w: 1360, h: 860 };
const ROW_H = 146;
const ROWS = 3;
const LIST_W = 1130;
const LIST_Y = -250;

const STATUS: Partial<Record<Ship['status'], string>> = { active: 'IN BATTLE', inbound: 'INBOUND', returning: 'HEADING HOME', docked: 'ON DECK', wrecked: 'WRECKED' };

export class ShipDownPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Image;
  private readonly back: Phaser.GameObjects.Rectangle;
  private content: Phaser.GameObjects.Container;
  private readonly wheel: (p: unknown, o: unknown, dx: number, dy: number) => void;
  private scroll = 0;
  private selected: number | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, depth: number, private readonly onClose: () => void) {
    const { width, height } = scene.scale;
    const dim = scene.add.rectangle(0, 0, width * 2, height * 2, 0x02040a, 0.55).setInteractive();
    this.back = scene.add.rectangle(0, 0, SMALL.w * 0.93, SMALL.h * 0.9, 0x04141c, 0.72);
    this.frame = scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(SMALL.w, SMALL.h).setAlpha(0.9);
    this.content = scene.add.container(0, 0);
    this.root = scene.add.container(width / 2, height / 2, [dim, this.back, this.frame, this.content]).setDepth(depth).setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 260 });
    this.wheel = (_p, _o, _dx, dy) => this.scrollBy(Math.sign(dy));
    this.showChoice();
  }

  setPosition(x: number, y: number): void {
    this.root.setPosition(x, y);
  }

  destroy(): void {
    this.scene.input.off('wheel', this.wheel);
    this.scene.tweens.killTweensOf([this.root, this.frame, this.back, this.content]);
    this.root.destroy();
  }

  // ---------------------------------------------------------------- step 1: what now?

  private showChoice(): void {
    const { world, scene } = this;
    const d = world.revive.decision;
    if (!d) return;
    const items: Phaser.GameObjects.GameObject[] = [
      text(scene, 0, -188, 'SHIP DOWN', 54, '#ff6b78').setOrigin(0.5),
    ];
    const free = world.revive.freeLeft;
    const note = d.cost === 0
      ? `${free} FREE REVIVE${free === 1 ? '' : 'S'} LEFT THIS LEVEL`
      : `NO FREE REVIVES LEFT   ·   YOU HAVE ${Math.floor(world.tech)} ALIEN TECH`;
    items.push(text(scene, 0, -136, note, 22, COLORS.uiText).setOrigin(0.5));
    const label = d.cost === 0 ? 'REVIVE: FREE' : `REVIVE: ${d.cost} ALIEN TECH`;
    const revive = new MetalButton(scene, 0, -62, label, () => {
      if (world.chooseRevive()) this.onClose();
    }, { width: 600, height: 84, accent: d.canRevive ? 0x3dffc5 : 0x44556a });
    if (!d.canRevive) revive.disableInteractive().setAlpha(0.5);
    items.push(revive);
    const after = d.cost === 0 ? (free === 1 ? `NEXT REVIVE: ${reviveCost(world.revive.paid)} ALIEN TECH` : '') : `THE ONE AFTER THAT: ${reviveCost(world.revive.paid + 1)} ALIEN TECH`;
    if (after) items.push(text(scene, 0, 0, after, 16, COLORS.uiDim).setOrigin(0.5));
    const take = new MetalButton(scene, 0, 65, d.canTakeOver ? 'USE A COMPANION SHIP' : 'NO COMPANION SHIP AVAILABLE', () => this.expand(), {
      width: 600, height: 84, fontSize: 26, accent: d.canTakeOver ? 0x38e8ff : 0x44556a,
    });
    if (!d.canTakeOver) take.disableInteractive().setAlpha(0.5);
    items.push(take, new MetalButton(scene, 0, 175, 'ABORT MISSION', () => {
      world.chooseAbort();
      this.onClose();
    }, { width: 360, height: 62, fontSize: 21, accent: 0xff5466 }));
    this.swap(items, 200);
  }

  // ---------------------------------------------------------------- step 2: which ship?

  /** The small window grows into the list. */
  private expand(): void {
    this.resize(BIG, () => {
      this.selected = null;
      this.scroll = 0;
      this.scene.input.on('wheel', this.wheel);
      this.drawList(220);
    });
  }

  private shrink(): void {
    this.scene.input.off('wheel', this.wheel);
    this.resize(SMALL, () => this.showChoice());
  }

  private resize(to: { w: number; h: number }, done: () => void): void {
    this.content.destroy();
    this.content = this.scene.add.container(0, 0);
    this.root.add(this.content);
    const opts = { duration: 380, ease: 'Cubic.easeInOut' };
    this.scene.tweens.add({ targets: this.back, displayWidth: to.w * 0.93, displayHeight: to.h * 0.9, ...opts });
    this.scene.tweens.add({ targets: this.frame, displayWidth: to.w, displayHeight: to.h, ...opts, onComplete: done });
  }

  /** Ships that can lead, best first, then the wrecks for reference. */
  private rows(): Ship[] {
    const { world } = this;
    return [...world.takeOverList(), ...world.ships.filter((s) => s !== world.player && s.status === 'wrecked')];
  }

  private scrollBy(n: number): void {
    const next = Phaser.Math.Clamp(this.scroll + n, 0, Math.max(0, this.rows().length - ROWS));
    if (next === this.scroll) return;
    this.scroll = next;
    this.drawList(0);
  }

  private drawList(fade: number): void {
    const { scene, world } = this;
    const rows = this.rows();
    const items: Phaser.GameObjects.GameObject[] = [
      text(scene, 0, -318, 'CHOOSE A SHIP TO LEAD', 38, '#9fe8ff').setOrigin(0.5),
      text(scene, 0, -276, 'It joins the fight with the hull it has now.', 18, COLORS.uiDim).setOrigin(0.5),
    ];
    rows.slice(this.scroll, this.scroll + ROWS).forEach((s, i) => items.push(this.row(s, LIST_Y + ROW_H * (i + 0.5))));
    if (rows.length > ROWS) {
      const g = scene.add.graphics();
      const x = LIST_W / 2 + 22;
      const h = ROW_H * ROWS;
      const k = ROWS / rows.length;
      g.fillStyle(0x0d2a38, 0.9).fillRoundedRect(x, LIST_Y, 10, h, 5);
      g.fillStyle(0x4fd8ff, 0.95).fillRoundedRect(x, LIST_Y + (h * this.scroll) / rows.length, 10, h * k, 5);
      items.push(g);
      const more = rows.length - ROWS - this.scroll;
      items.push(text(scene, 0, LIST_Y + h + 16, more > 0 ? `▼  ${more} MORE   ·   DRAG TO SCROLL` : '▲  DRAG TO SCROLL', 15, COLORS.uiDim).setOrigin(0.5));
    }
    const pick = world.takeOverList().find((s) => s.id === this.selected);
    const lead = new MetalButton(scene, 150, 300, pick ? `LEAD ${pick.def.name.toUpperCase()}` : 'LEAD', () => {
      if (this.selected !== null && world.chooseTakeOver(this.selected)) this.onClose();
    }, { width: 520, height: 84, accent: pick ? 0xffc21a : 0x44556a });
    if (!pick) lead.disableInteractive().setAlpha(0.45);
    items.push(lead, new MetalButton(scene, -310, 300, 'BACK', () => this.shrink(), { width: 300, height: 84, fontSize: 24, accent: 0x44556a }));
    this.swap(items, fade);
  }

  private row(s: Ship, y: number): Phaser.GameObjects.Container {
    const { scene } = this;
    const usable = s.status !== 'wrecked';
    const chosen = s.id === this.selected;
    const w = LIST_W;
    const h = ROW_H - 14;
    const g = scene.add.graphics();
    g.fillStyle(chosen ? 0x12485c : 0x082430, chosen ? 0.92 : 0.7).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    g.lineStyle(chosen ? 4 : 2, chosen ? 0xffc21a : 0x4fd8ff, chosen ? 1 : 0.4).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    const tier = s.def.tier ?? 0;
    const art = scene.add.image(-w / 2 + 78, 0, TEX.ship(s.def.id, tier)).setDisplaySize(112, 112);
    const hull = Phaser.Math.Clamp(s.hull / s.maxHull, 0, 1);
    const barX = 40;
    const barW = 320;
    g.fillStyle(0x000000, 0.6).fillRoundedRect(barX, 4, barW, 18, 6);
    if (hull > 0) g.fillStyle(hull > 0.3 ? COLORS.hullGood : COLORS.hullLow, 0.95).fillRoundedRect(barX, 4, Math.max(12, barW * hull), 18, 6);
    const parts: Phaser.GameObjects.GameObject[] = [
      g, art,
      text(scene, -w / 2 + 160, -26, s.def.name.toUpperCase(), 30, `#${s.def.color.toString(16).padStart(6, '0')}`).setOrigin(0, 0.5),
      text(scene, -w / 2 + 160, 18, `${TIER_NAMES[tier]}  ${'★'.repeat(tier + 1)}${'☆'.repeat(MAX_TIER - tier)}`, 21, COLORS.warn).setOrigin(0, 0.5),
      text(scene, barX, -20, `HULL  ${Math.ceil(Math.max(0, s.hull))} / ${s.maxHull}   (${Math.round(hull * 100)}%)`, 19).setOrigin(0, 0.5),
      text(scene, w / 2 - 26, 0, STATUS[s.status] ?? '', 18, usable ? COLORS.comm : '#ff7a7a').setOrigin(1, 0.5),
    ];
    if (!usable) art.setTint(0x664444);
    const row = scene.add.container(0, y, parts).setAlpha(usable ? 1 : 0.45).setSize(w, h).setInteractive();
    row.on('pointerup', (p: Phaser.Input.Pointer) => {
      const dy = p.y - p.downY;
      if (Math.abs(dy) > 40) {
        this.scrollBy(dy < 0 ? Math.max(1, Math.round(-dy / ROW_H)) : -Math.max(1, Math.round(dy / ROW_H)));
        return;
      }
      if (!usable) return;
      uiClick();
      this.selected = s.id;
      this.drawList(0);
    });
    return row;
  }

  private swap(items: Phaser.GameObjects.GameObject[], fade: number): void {
    this.scene.tweens.killTweensOf(this.content);
    this.content.destroy();
    this.content = this.scene.add.container(0, 0, items).setAlpha(fade > 0 ? 0 : 1);
    this.root.add(this.content);
    if (fade > 0) this.scene.tweens.add({ targets: this.content, alpha: 1, duration: fade });
  }
}
