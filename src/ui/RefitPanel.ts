/**
 * The pause before a boss: repairs first, then power-ups for the player's own
 * ship, then ADVANCE. It stands on the right so the squad stays in view and
 * the left thumb can still fly and pick up what is left lying around.
 *
 * Prices and rules are in meta/refit.ts; `changed` saves the profile.
 */
import Phaser from 'phaser';
import { launch, purchase } from '../audio/sounds';
import { COLORS } from '../config/display';
import { POWERUP_PRICE, SUPPLY_SLOTS } from '../config/economy';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import type { Result } from '../meta/fleet';
import { buySupply, purse, repairAll, repairAllPrice, repairPrice, repairShip } from '../meta/refit';
import type { Profile } from '../platform/profile';
import { TEX } from '../render/textures';
import type { Ship } from '../sim/types';
import type { World } from '../sim/World';
import { MetalButton } from './MetalButton';
import { panel, text } from './screen';

const W = 780;
const PAD = 28;
const ROW = 78;
const KINDS = Object.keys(POWERUPS) as PowerUpKind[];
/** Every purchase has its own sound. */
const quiet = (): void => undefined;

export class RefitPanel {
  private readonly root: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.Container;
  private shown = '';
  private h = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly profile: Profile, private readonly world: World, depth: number, private readonly changed: () => void, private readonly say: (msg: string) => void) {
    this.body = scene.add.container(0, 0);
    this.root = scene.add.container(0, 0, [this.body]).setDepth(depth);
    this.refresh();
    this.layout();
    const x = this.root.x;
    this.root.setX(x + W).setAlpha(0);
    scene.tweens.add({ targets: this.root, x, alpha: 1, duration: 420, delay: 350, ease: 'Cubic.easeOut' });
  }

  layout(): void {
    const { width, height } = this.scene.scale;
    const k = Math.min(1, (height - 150) / this.h);
    this.scene.tweens.killTweensOf(this.root);
    this.root.setAlpha(1).setScale(k).setPosition(width - (W + 24) * k, 124);
  }

  /** Call every frame: redraws when a hull, the EXP or the pack has changed. */
  refresh(): void {
    const w = this.world;
    const key = [purse(this.profile, w), w.supply.join(), ...w.ships.map((s) => `${s.status}${Math.round(s.hull)}`)].join('|');
    if (key === this.shown) return;
    this.shown = key;
    this.build();
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.root);
    this.root.destroy();
  }

  private act(r: Result): void {
    if (!r.ok) {
      this.say(r.reason);
      return;
    }
    purchase();
    this.changed();
    // Not refresh(): the button being pressed must outlive its own click.
    this.scene.time.delayedCall(0, () => this.root.active && this.refresh());
  }

  private build(): void {
    const { scene, world, profile } = this;
    const exp = purse(profile, world);
    this.body.destroy();
    const items: Phaser.GameObjects.GameObject[] = [];
    const say = (x: number, y: number, s: string, size: number, color?: string) => {
      const t = text(scene, x, y, s, size, color).setOrigin(0, 0.5);
      items.push(t);
      return t;
    };
    const button = (x: number, y: number, w: number, h: number, label: string, cost: number, fn: () => void, size = 21) =>
      items.push(new MetalButton(scene, x, y, label, fn, { width: w, height: h, fontSize: size, buy: exp >= cost, accent: 0x44556a, sound: quiet }));

    say(PAD, 44, 'BOSS AHEAD', 38, COLORS.warn);
    say(W - PAD, 44, `${exp.toLocaleString('en-US')} EXP`, 28, COLORS.comm).setOrigin(1, 0.5);

    let y = 88;
    const bars = scene.add.graphics();
    const ships = [world.player, ...world.ships.filter((s) => s !== world.player && s.status !== 'scrapped')];
    for (const s of ships) {
      this.row(s, y + ROW / 2, bars, items, say, button);
      y += ROW;
    }
    items.push(bars);

    const all = repairAllPrice(world);
    y += 10;
    if (all === 0) say(W / 2, y + 28, ships.length > 1 ? 'EVERY SHIP IN ONE PIECE' : 'YOUR SHIP IS IN ONE PIECE', 22, COLORS.comm).setOrigin(0.5);
    else if (ships.length > 1) button(W / 2, y + 34, W - PAD * 2, 72, `REPAIR ALL   ${all} EXP`, all, () => this.act(repairAll(profile, world) > 0 ? { ok: true } : { ok: false, reason: `NEED ${all} EXP` }), 26);
    y += all === 0 || ships.length === 1 ? 62 : 84;

    say(PAD, y + 20, 'POWER-UPS', 24);
    const pack = Array.from({ length: SUPPLY_SLOTS }, (_, i) => world.supply[i]);
    pack.forEach((k, i) => {
      const x = W - PAD - 30 - (SUPPLY_SLOTS - 1 - i) * 70;
      items.push(scene.add.rectangle(x, y + 20, 58, 44, k ? POWERUPS[k].color : 0x0a1322, k ? 0.35 : 0.8).setStrokeStyle(2, k ? POWERUPS[k].color : 0x44556a, 0.9));
      if (k) say(x, y + 20, POWERUPS[k].glyph, 20, '#ffffff').setOrigin(0.5);
    });
    y += 54;
    const cw = (W - PAD * 2 - 24) / 3;
    KINDS.forEach((k, i) => {
      const x = PAD + (i % 3) * (cw + 12);
      const top = y + Math.floor(i / 3) * 112;
      const name = say(x + cw / 2, top + 14, POWERUPS[k].name.toUpperCase(), 16, COLORS.uiDim).setOrigin(0.5);
      name.setScale(Math.min(1, cw / name.width));
      const full = world.supply.length >= SUPPLY_SLOTS;
      button(x + cw / 2, top + 62, cw, 66, `${POWERUPS[k].glyph}   ${POWERUP_PRICE[k]} EXP`, full ? Infinity : POWERUP_PRICE[k], () => this.act(buySupply(profile, world, k)), 21);
    });
    y += 232;
    items.push(new MetalButton(scene, W / 2, y + 50, 'ADVANCE', () => world.advance(), { width: W - PAD * 2, height: 100, fontSize: 40, accent: 0xffc21a, sound: launch }));
    this.h = y + 118;
    const glass = panel(scene, 0, 0, W, this.h, 0xffc21a);
    const block = scene.add.zone(W / 2, this.h / 2, W, this.h).setInteractive();
    this.body = scene.add.container(0, 0, [glass, block, ...items]);
    this.root.add(this.body);
  }

  private row(
    s: Ship, y: number, g: Phaser.GameObjects.Graphics, items: Phaser.GameObjects.GameObject[],
    say: (x: number, y: number, s: string, size: number, color?: string) => Phaser.GameObjects.Text,
    button: (x: number, y: number, w: number, h: number, label: string, cost: number, fn: () => void) => void,
  ): void {
    const wreck = s.status === 'wrecked';
    const share = wreck ? 0 : Phaser.Math.Clamp(s.hull / s.maxHull, 0, 1);
    const img = this.scene.add.image(PAD + 32, y, TEX.ship(s.def.id, s.def.tier ?? 0)).setDisplaySize(64, 64);
    if (wreck) img.setTint(0x664444);
    items.push(img);
    say(PAD + 78, y - 16, s === this.world.player ? `${s.def.name.toUpperCase()}  ·  YOU` : s.def.name.toUpperCase(), 21, wreck ? '#ff7a7a' : COLORS.uiText);
    const bar = 340;
    g.fillStyle(0x000000, 0.6).fillRoundedRect(PAD + 78, y + 6, bar, 18, 5);
    if (share > 0) g.fillStyle(share > 0.3 ? COLORS.hullGood : COLORS.hullLow, 0.95).fillRoundedRect(PAD + 80, y + 8, (bar - 4) * share, 14, 4);
    say(PAD + 78 + bar + 12, y + 15, wreck ? 'DOWN' : `${Math.round(share * 100)}%`, 17, wreck ? '#ff7a7a' : COLORS.uiDim);
    const cost = repairPrice(s);
    if (cost > 0) button(W - PAD - 100, y, 200, 62, `REPAIR ${cost}`, cost, () => this.act(repairShip(this.profile, this.world, s)));
  }
}
