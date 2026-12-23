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
import { drawHoloTile, HOLO, HoloButton, holoCollapse, holoOpen } from './holo';
import { text } from './screen';

const SMALL = { w: 940, h: 600 };
const BIG = { w: 1360, h: 860 };
const ROW_H = 128;
const ROWS = 3;
const LIST_W = 1090;
const LIST_Y = -214;
/** Every button on the panel is this tall, with the same gap between neighbours. */
const BTN_H = 70;
const BTN_GAP = 26;

const STATUS: Partial<Record<Ship['status'], string>> = { active: 'IN BATTLE', inbound: 'INBOUND', returning: 'HEADING HOME', docked: 'ON DECK', wrecked: 'WRECKED' };

export class ShipDownPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly frame: Phaser.GameObjects.Image;
  private readonly back: Phaser.GameObjects.Rectangle;
  private content: Phaser.GameObjects.Container;
  private readonly wheel: (p: unknown, o: unknown, dx: number, dy: number) => void;
  private scroll = 0;
  private selected: number | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, depth: number, private readonly onClose: () => void) {
    const { width, height } = scene.scale;
    this.dim = scene.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x02040a, 0.55).setInteractive().setDepth(depth).setAlpha(0);
    this.back = scene.add.rectangle(0, 0, SMALL.w * 0.93, SMALL.h * 0.9, 0x04141c, 0.72);
    this.frame = scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(SMALL.w, SMALL.h).setAlpha(0.9);
    this.content = scene.add.container(0, 0);
    this.root = scene.add.container(width / 2, height / 2, [this.back, this.frame, this.content]).setDepth(depth + 1);
    scene.tweens.add({ targets: this.dim, alpha: 1, duration: 260 });
    this.wheel = (_p, _o, _dx, dy) => this.scrollBy(Math.sign(dy));
    this.showChoice();
    holoOpen(scene, this.root);
  }

  setPosition(x: number, y: number): void {
    this.root.setPosition(x, y);
    this.dim.setPosition(x, y);
  }

  destroy(): void {
    this.scene.input.off('wheel', this.wheel);
    this.scene.tweens.killTweensOf([this.root, this.dim, this.frame, this.back, this.content]);
    this.dim.destroy();
    this.root.destroy();
  }

  /** The choice is made: the fight goes on at once while the projection dies. */
  private close(): void {
    this.scene.input.off('wheel', this.wheel);
    this.dim.disableInteractive();
    this.scene.tweens.add({ targets: this.dim, alpha: 0, duration: 380 });
    holoCollapse(this.scene, this.root, () => this.destroy());
    this.onClose();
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
    const at = (i: number) => -52 + i * (BTN_H + BTN_GAP);
    items.push(new HoloButton(scene, 0, at(0), label, () => {
      if (world.chooseRevive()) this.close();
    }, { width: 580, height: BTN_H, fontSize: 28, enabled: d.canRevive, primary: true }));
    const after = d.cost === 0 ? (free === 1 ? `NEXT REVIVE: ${reviveCost(world.revive.paid)} ALIEN TECH` : '') : `THE ONE AFTER THAT: ${reviveCost(world.revive.paid + 1)} ALIEN TECH`;
    if (after) items.push(text(scene, 0, 194, after, 16, HOLO.dim).setOrigin(0.5));
    items.push(new HoloButton(scene, 0, at(1), d.canTakeOver ? 'USE A COMPANION SHIP' : 'NO COMPANION SHIP AVAILABLE', () => this.expand(), {
      width: 580, height: BTN_H, enabled: d.canTakeOver,
    }), new HoloButton(scene, 0, at(2), 'ABORT MISSION', () => {
      world.chooseAbort();
      this.close();
    }, { width: 580, height: BTN_H }));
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

  /** BACK: the list collapses and the small window comes up in its place. */
  private shrink(): void {
    this.scene.input.off('wheel', this.wheel);
    holoCollapse(this.scene, this.root, () => {
      this.back.setDisplaySize(SMALL.w * 0.93, SMALL.h * 0.9);
      this.frame.setDisplaySize(SMALL.w, SMALL.h);
      this.showChoice();
      holoOpen(this.scene, this.root);
    });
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
      text(scene, 0, -290, 'CHOOSE A SHIP TO LEAD', 36, HOLO.text).setOrigin(0.5),
      text(scene, 0, -248, 'It joins the fight with the hull it has now.', 18, HOLO.dim).setOrigin(0.5),
    ];
    rows.slice(this.scroll, this.scroll + ROWS).forEach((s, i) => items.push(this.row(s, LIST_Y + ROW_H * (i + 0.5))));
    if (rows.length > ROWS) {
      const g = scene.add.graphics();
      const x = LIST_W / 2 + 10;
      const h = ROW_H * ROWS;
      const k = ROWS / rows.length;
      g.fillStyle(HOLO.light, 0.12).fillRect(x, LIST_Y, 6, h);
      g.fillStyle(HOLO.light, 0.8).fillRect(x, LIST_Y + (h * this.scroll) / rows.length, 6, h * k);
      items.push(g);
      const more = rows.length - ROWS - this.scroll;
      items.push(text(scene, 0, LIST_Y + h + 14, more > 0 ? `▼  ${more} MORE   ·   DRAG TO SCROLL` : '▲  DRAG TO SCROLL', 15, HOLO.dim).setOrigin(0.5));
    }
    const pick = world.takeOverList().find((s) => s.id === this.selected);
    const back = 300;
    const lead = 520;
    const x0 = -(back + BTN_GAP + lead) / 2;
    const by = 250;
    items.push(new HoloButton(scene, x0 + back / 2, by, 'BACK', () => this.shrink(), { width: back, height: BTN_H }));
    items.push(new HoloButton(scene, x0 + back + BTN_GAP + lead / 2, by, pick ? `LEAD ${pick.def.name.toUpperCase()}` : 'LEAD', () => {
      if (this.selected !== null && world.chooseTakeOver(this.selected)) this.close();
    }, { width: lead, height: BTN_H, fontSize: 28, enabled: !!pick, primary: true }));
    this.swap(items, fade);
  }

  private row(s: Ship, y: number): Phaser.GameObjects.Container {
    const { scene } = this;
    const usable = s.status !== 'wrecked';
    const chosen = s.id === this.selected;
    const w = LIST_W;
    const h = ROW_H - 14;
    const g = scene.add.graphics();
    drawHoloTile(g, w, h, chosen);
    const tier = s.def.tier ?? 0;
    const art = scene.add.image(-w / 2 + 78, 0, TEX.ship(s.def.id, tier)).setDisplaySize(98, 98).setTint(0xa6e6ff).setAlpha(chosen ? 1 : 0.8);
    const hull = Phaser.Math.Clamp(s.hull / s.maxHull, 0, 1);
    const barX = 10;
    const barW = 300;
    // The bar is light too; only a hull close to failing breaks the palette.
    g.lineStyle(1.5, HOLO.light, 0.45).strokeRect(barX, 6, barW, 14);
    if (hull > 0) g.fillStyle(hull > 0.3 ? HOLO.light : COLORS.hullLow, 0.7).fillRect(barX + 3, 9, Math.max(6, (barW - 6) * hull), 8);
    const parts: Phaser.GameObjects.GameObject[] = [
      g, art,
      text(scene, -w / 2 + 160, -26, s.def.name.toUpperCase(), 30, chosen ? HOLO.bright : HOLO.text).setOrigin(0, 0.5),
      text(scene, -w / 2 + 160, 18, `${TIER_NAMES[tier]}  ${'★'.repeat(tier + 1)}${'☆'.repeat(MAX_TIER - tier)}`, 20, HOLO.dim).setOrigin(0, 0.5),
      text(scene, barX, -20, `HULL  ${Math.ceil(Math.max(0, s.hull))} / ${s.maxHull}   (${Math.round(hull * 100)}%)`, 19, HOLO.text).setOrigin(0, 0.5),
      text(scene, w / 2 - 26, 0, STATUS[s.status] ?? '', 18, usable ? HOLO.text : '#ff9aa4').setOrigin(1, 0.5),
    ];
    if (!usable) art.setTint(0x4a6f80);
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
