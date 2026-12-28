/**
 * Fleet: the pilot's ships and who flies along.
 *
 * - Card carousel of owned ships (swipe or arrows). Tap a card to flip it
 *   between stats and the upgrade path.
 * - Under the card: upgrade, set lead, add/remove from squad. Rename and sell are on its back.
 * - Left: lineup and wing spots. Right: supply pack and the selected ship's specials.
 * - LAUNCH starts the battle; it needs a lead ship.
 *
 * Every rule lives in meta/fleet.ts; this scene only shows and calls them.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { MAX_TIER, MAX_WINGS, SUPPLY_SLOTS, TIER_DAMAGE_BONUS, TIER_HULL_BONUS, TIER_NAMES, TIER_SPEED_BONUS, upgradeCost } from '../config/economy';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIPS } from '../config/ships';
import { LOADOUT_SIZE } from '../config/specials';
import { music } from '../audio/Music';
import { launch as launchSound, purchase, shipSurf, shipUpgrade, uiConfirm, uiDeny } from '../audio/sounds';
import { samples } from '../audio/Samples';
import {
  buyWing, canLaunch, canUpgrade, findShip, packSupply, rename, sell, sellValue, setLead, shipDefFor,
  toggleSquad, unpackSupply, upgrade, wingPrice, type Result,
} from '../meta/fleet';
import type { FleetShip } from '../platform/profile';
import { ahead } from '../meta/goals';
import { TEX } from '../render/textures';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { flyOut } from '../ui/HangarShip';
import { MetalButton } from '../ui/MetalButton';
import { RenameOverlay } from '../ui/RenameOverlay';
import { showRankOrders } from '../ui/RankOrdersPanel';
import { showSpecials } from '../ui/SpecialsPanel';
import { showShipViewer } from '../ui/ShipViewer';
import { MenuTutor } from '../tutorial/MenuTutor';
import { rankLine, StatsPanel } from '../ui/StatsPanel';
import { goTo, openDoors, panel, restartOnResize, text, title, Toast, type MenuData } from '../ui/screen';

const CARD_W = 500;
const CARD_H = 600;
/** The selected card is drawn larger than its neighbours. */
const CARD_SCALE = 1.18;
/** For buttons whose action makes its own sound. */
const quiet = (): void => undefined;

export class FleetScene extends Phaser.Scene {
  private data_!: MenuData;
  private backdrop!: HangarBackdrop;
  private stats!: StatsPanel;
  private toast!: Toast;
  private ui: Phaser.GameObjects.Container | null = null;
  private index = 0;
  private flipped = false;
  private dragX: number | null = null;

  constructor() {
    super('fleet');
  }

  create(data: MenuData): void {
    this.data_ = data;
    this.ui = null;
    this.flipped = false;
    const p = data.profile;
    // Start on the lead ship.
    this.index = Math.max(0, p.fleet.findIndex((s) => s.uid === p.lineup.lead));
    this.backdrop = new HangarBackdrop(this, true);
    music.play('menu');
    title(this, 'FLEET');
    text(this, this.scale.width / 2, 120, `ENDLESS · ${ahead(p)}`, 24, COLORS.uiDim).setOrigin(0.5);
    this.stats = new StatsPanel(this, {
      x: this.scale.width - 325, y: -8, width: 600,
      rank: () => data.profile.skill.rank,
      lines: () => [
        rankLine(data.profile.skill.rank),
        { label: 'EXP', value: data.profile.exp.toLocaleString('en-US') },
        { label: 'TECH', value: `◆ ${data.profile.tech}` },
      ],
    });
    this.toast = new Toast(this, 165);
    new MetalButton(this, 150, 60, 'BACK', () => this.back(), { width: 220, height: 64, fontSize: 24, accent: 0x44556a });

    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (Math.abs(ptr.x - this.scale.width / 2) < CARD_W && Math.abs(ptr.y - 540) < CARD_H / 2) this.dragX = ptr.x;
    });
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (this.dragX !== null && Math.abs(ptr.x - this.dragX) > 90) this.turn(ptr.x < this.dragX ? 1 : -1);
      this.dragX = null;
    });
    this.build();
    MenuTutor.attach(this, 'fleet', data);
    openDoors(this);
    restartOnResize(this, data);
  }

  override update(time: number, delta: number): void {
    this.backdrop.update(time, delta / 1000);
  }

  handleBack(): 'exit' | 'handled' {
    this.back();
    return 'handled';
  }

  private back(): void {
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
  }

  private get profile() {
    return this.data_.profile;
  }

  private get selected(): FleetShip | undefined {
    return this.profile.fleet[this.index];
  }

  /** Applies a rule result: save + refresh on success, explain on failure. `sound` replaces the confirm tone. */
  private act(r: Result, okMsg: string, sound?: () => void): void {
    if (!r.ok) {
      this.toast.show(r.reason, false);
      return;
    }
    sound?.();
    this.toast.show(okMsg, true, !!sound);
    this.data_.store.save(this.profile);
    this.stats.refresh();
    this.build();
  }

  private turn(dir: number): void {
    const n = this.profile.fleet.length;
    if (n < 2) return;
    shipSurf();
    this.index = (this.index + dir + n) % n;
    this.flipped = false;
    this.build();
  }

  // ---------------------------------------------------------------- layout

  private build(): void {
    this.ui?.destroy();
    const { width, height } = this.scale;
    const items: Phaser.GameObjects.GameObject[] = [];
    this.ui = this.add.container(0, 0, items);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.ui!.add(o);
      return o;
    };
    const p = this.profile;
    this.index = Math.min(this.index, Math.max(0, p.fleet.length - 1));

    if (p.fleet.length === 0) {
      add(text(this, width / 2, height / 2 - 60, 'NO SHIPS IN YOUR FLEET', 44).setOrigin(0.5));
      add(text(this, width / 2, height / 2, 'Your first Falcon is waiting in the Store, free of charge.', 26, COLORS.uiDim).setOrigin(0.5));
      add(new MetalButton(this, width / 2, height / 2 + 110, 'GO TO STORE', () => goTo(this, 'store', { ...this.data_, returnTo: 'fleet' }), { width: 420, accent: 0x3dffc5 }));
      return;
    }

    this.buildCarousel(add, width / 2, 525);
    this.buildActions(add, width / 2, 960);
    this.buildLineup(add, 40, 200);
    this.buildSupply(add, width - 440, 200);

    add(new MetalButton(this, 240, 815, 'RANK ORDERS', () => showRankOrders(this, p.skill.rank), {
      width: 400, height: 70, fontSize: 24, accent: p.skill.rank.review > 0 ? 0xff5466 : 0xffc21a,
    }));

    const launch = canLaunch(p);
    add(new MetalButton(this, width - 250, height - 70, 'LAUNCH', () => this.launch(), {
      width: 400, height: 90, fontSize: 34, accent: launch.ok ? 0xffc21a : 0x44556a,
      sound: launch.ok ? launchSound : quiet,
    }));
    add(new MetalButton(this, 250, height - 70, 'STORE', () => goTo(this, 'store', { ...this.data_, returnTo: 'fleet' }), {
      width: 300, height: 70, fontSize: 26, accent: 0x3dffc5,
    }));
  }

  private buildCarousel(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, cx: number, cy: number): void {
    const fleet = this.profile.fleet;
    const n = fleet.length;
    // Neighbours first so the selected card draws on top.
    if (n > 1) {
      for (const dir of n > 2 ? [-1, 1] : [1]) {
        const s = fleet[(this.index + dir + n) % n]!;
        const card = add(this.card(s, false));
        card.setPosition(cx + dir * 430, cy + 20).setScale(0.62).setAlpha(0.45);
        card.setInteractive(new Phaser.Geom.Rectangle(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H), Phaser.Geom.Rectangle.Contains);
        card.on('pointerup', () => this.turn(dir));
      }
      const ax = (CARD_W * CARD_SCALE) / 2 + 55;
      add(new MetalButton(this, cx - ax, cy, '<', () => this.turn(-1), { width: 80, height: 110, fontSize: 40, sound: quiet }));
      add(new MetalButton(this, cx + ax, cy, '>', () => this.turn(1), { width: 80, height: 110, fontSize: 40, sound: quiet }));
    }
    const sel = this.selected!;
    const card = add(this.card(sel, this.flipped));
    card.setPosition(cx, cy).setScale(CARD_SCALE);
    card.setInteractive(new Phaser.Geom.Rectangle(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H), Phaser.Geom.Rectangle.Contains);
    card.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (Math.abs(ptr.x - ptr.downX) > 30) return; // that was a swipe
      // Tap cycle: stats -> upgrades -> close-up view -> stats.
      if (this.flipped) {
        this.flipped = false;
        this.build();
        showShipViewer(this, sel.type, sel.tier, sel.name);
        return;
      }
      this.tweens.add({
        targets: card, scaleX: 0, duration: 120, ease: 'Sine.easeIn',
        onComplete: () => {
          this.flipped = true;
          this.build();
        },
      });
    });
    add(text(this, cx, cy + (CARD_H * CARD_SCALE) / 2 + 18, `${this.index + 1} / ${n}   ·   TAP CARD FOR ${this.flipped ? 'A CLOSE-UP VIEW' : 'UPGRADES'}`, 18, COLORS.uiDim).setOrigin(0.5));
  }

  /** A ship card: stats on the front, upgrade path on the back. */
  private card(s: FleetShip, back: boolean): Phaser.GameObjects.Container {
    const base = SHIPS[s.type];
    const def = shipDefFor(s);
    const p = this.profile;
    const role = s.uid === p.lineup.lead ? 'LEAD' : p.lineup.squad.includes(s.uid) ? 'SQUAD' : 'RESERVE';
    const parts: Phaser.GameObjects.GameObject[] = [];
    const g = this.add.graphics();
    g.fillStyle(0x0a1322, 0.96).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 22);
    g.fillStyle(base.color, 0.08).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, 260, { tl: 22, tr: 22, bl: 0, br: 0 });
    g.lineStyle(3, base.color, 0.9).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 22);
    parts.push(g);
    const t = (x: number, y: number, str: string, size: number, color: string = COLORS.uiText) => {
      const o = text(this, x, y, str, size, color);
      parts.push(o);
      return o;
    };
    const hex = `#${base.color.toString(16).padStart(6, '0')}`;
    t(0, -CARD_H / 2 + 34, s.name, 36, hex).setOrigin(0.5);
    const kind = s.name === base.name.toUpperCase() ? base.role : `${base.name} · ${base.role}`;
    t(0, -CARD_H / 2 + 72, kind.toUpperCase(), 18, COLORS.uiDim).setOrigin(0.5);
    t(CARD_W / 2 - 20, -CARD_H / 2 + 20, role, 16, role === 'RESERVE' ? COLORS.uiDim : COLORS.warn).setOrigin(1, 0);

    if (!back) {
      const glow = this.add.image(0, -100, TEX.glow).setTint(base.color).setAlpha(0.35).setDisplaySize(330, 330);
      const img = this.add.image(0, -100, TEX.ship(s.type, s.tier)).setDisplaySize(250, 250);
      parts.push(glow, img);
      t(0, 22, `${TIER_NAMES[s.tier]}  ${'★'.repeat(s.tier + 1)}${'☆'.repeat(MAX_TIER - s.tier)}`, 24, COLORS.warn).setOrigin(0.5);
      const bars: [string, number][] = [
        ['HULL', def.hull / 300],
        ['SPEED', def.speed / 480],
        ['THRUSTERS', (s.tier + 0.4) / (MAX_TIER + 0.4)],
        ['FIREPOWER', Math.min(1, (def.weapon.damage * (def.weapon.pellets ?? 1)) / def.weapon.cooldown / 180)],
      ];
      bars.forEach(([label, k], i) => {
        const y = 62 + i * 38;
        t(-CARD_W / 2 + 30, y, label, 18, COLORS.uiDim);
        const bar = this.add.graphics();
        bar.fillStyle(0x000000, 0.6).fillRoundedRect(-30, y + 4, 230, 14, 6);
        bar.fillStyle(base.color, 0.95).fillRoundedRect(-30, y + 4, 230 * Math.min(1, k), 14, 6);
        parts.push(bar);
      });
      t(0, 222, `HEAVY: ${base.heavy.name.toUpperCase()}`, 18).setOrigin(0.5);
      t(0, 256, base.signature, 15, COLORS.uiDim).setOrigin(0.5, 0).setAlign('center').setWordWrapWidth(CARD_W - 50);
    } else {
      t(0, -CARD_H / 2 + 120, 'UPGRADE PATH', 26).setOrigin(0.5);
      for (let tier = 0; tier <= MAX_TIER; tier++) {
        const y = -CARD_H / 2 + 175 + tier * 62;
        const owned = tier <= s.tier;
        const icon = this.add.image(-CARD_W / 2 + 60, y, TEX.ship(s.type, tier)).setDisplaySize(52, 52).setAlpha(owned ? 1 : 0.35);
        parts.push(icon);
        const pct = (bonus: number) => Math.round(tier * bonus * 100);
        const bonus = tier === 0 ? 'Drifts hard in fast turns' : `+${pct(TIER_HULL_BONUS)}% HULL  +${pct(TIER_DAMAGE_BONUS)}% DAMAGE  +${pct(TIER_SPEED_BONUS)}% SPEED`;
        t(-CARD_W / 2 + 100, y - 24, `${TIER_NAMES[tier]}   THRUSTERS LV ${tier}`, 18, owned ? COLORS.comm : COLORS.uiDim);
        t(-CARD_W / 2 + 100, y + 2, bonus, 14, owned ? COLORS.uiText : COLORS.uiDim);
      }
      if (s.tier < MAX_TIER) {
        const c = upgradeCost(s.type, s.tier);
        const can = canUpgrade(p, s);
        parts.push(new MetalButton(this, 0, 150, `UPGRADE: ${c.exp} EXP + ${c.tech} ◆`, () => {
          this.act(upgrade(p, s), `${s.name} UPGRADED TO ${TIER_NAMES[s.tier]}`, shipUpgrade);
        }, { width: 440, height: 84, fontSize: 23, buy: can.ok, accent: 0x44556a, sound: quiet }));
      } else {
        t(0, 150, 'FULLY UPGRADED', 26, COLORS.warn).setOrigin(0.5);
      }
      parts.push(new MetalButton(this, 112, 242, `SELL FOR ${sellValue(s)} EXP`, () => {
        this.act(sell(p, s), `${s.name} SOLD`, purchase);
      }, { width: 216, height: 62, fontSize: 18, accent: 0xff5466 }));
      parts.push(new MetalButton(this, -112, 242, 'RENAME', () => {
        new RenameOverlay(this, s.name, (name) => {
          if (name !== null) this.act(rename(s, name), 'NAME SAVED');
        });
      }, { width: 216, height: 62, fontSize: 18, accent: 0x9db4ff }));
    }
    return this.add.container(0, 0, parts);
  }

  private buildActions(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, cx: number, y: number): void {
    const p = this.profile;
    const s = this.selected!;
    const isLead = s.uid === p.lineup.lead;
    const inSquad = p.lineup.squad.includes(s.uid);
    const buttons: { label: string; fn: () => void; w: number; accent: number; buy?: boolean }[] = [];
    if (s.tier < MAX_TIER) {
      const c = upgradeCost(s.type, s.tier);
      buttons.push({
        label: `${isLead ? 'UPGRADE TO ' : ''}${TIER_NAMES[s.tier + 1]!.toUpperCase()}:  ${c.exp} EXP + ${c.tech} ◆`, w: isLead ? 520 : 370, accent: 0x44556a, buy: canUpgrade(p, s).ok,
        fn: () => this.act(upgrade(p, s), `${s.name} UPGRADED TO ${TIER_NAMES[s.tier + 1]}`, shipUpgrade),
      });
    }
    if (!isLead) {
      buttons.push({ label: 'SET AS LEAD', w: 260, accent: 0xffc21a, fn: () => this.act(setLead(p, s), `${s.name} WILL LEAD`) });
      buttons.push({
        label: inSquad ? 'LEAVE BEHIND' : 'TAKE ALONG', w: 260, accent: 0x38e8ff,
        fn: () => this.act(toggleSquad(p, s), inSquad ? `${s.name} IN RESERVE` : `${s.name} JOINS THE SQUAD`),
      });
    }
    let x = cx - (buttons.reduce((t, b) => t + b.w + 18, -18)) / 2;
    for (const b of buttons) {
      add(new MetalButton(this, x + b.w / 2, y, b.label, b.fn, { width: b.w, height: 82, fontSize: 21, accent: b.accent, buy: b.buy, sound: b.label.includes('EXP') ? quiet : undefined }));
      x += b.w + 18;
    }
  }

  private buildLineup(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, x: number, y: number): void {
    const p = this.profile;
    const w = 400;
    add(panel(this, x, y, w, 560));
    add(text(this, x + 24, y + 20, 'LINEUP', 28));
    const lead = findShip(p, p.lineup.lead);
    const row = (yy: number, label: string, s: FleetShip | undefined, color: string) => {
      add(text(this, x + 24, yy, label, 16, COLORS.uiDim));
      add(text(this, x + 110, yy - 4, s ? s.name : '—', 22, color));
      if (s) add(this.add.image(x + w - 46, yy + 8, TEX.ship(s.type, s.tier)).setDisplaySize(44, 44));
    };
    row(y + 74, 'LEAD', lead, COLORS.warn);
    for (let i = 0; i < MAX_WINGS; i++) {
      const yy = y + 124 + i * 50;
      if (i < p.wings) row(yy, `WING ${i + 1}`, findShip(p, p.lineup.squad[i] ?? -1), COLORS.uiText);
      else {
        add(text(this, x + 24, yy, `WING ${i + 1}`, 16, COLORS.uiDim));
        add(text(this, x + 110, yy - 2, 'LOCKED', 18, '#4d6076'));
      }
    }
    const cost = wingPrice(p);
    if (cost === null) {
      add(text(this, x + 24, y + 350, 'All four places at your side are yours. Pick who fills them.', 17, COLORS.uiDim).setWordWrapWidth(w - 48));
    } else {
      add(text(this, x + 24, y + 340, p.wings === 0 ? 'Buy a place at your side and a second ship flies with you.' : 'One more ship at your side.', 17, COLORS.uiDim).setWordWrapWidth(w - 48));
      add(new MetalButton(this, x + w / 2, y + 436, `UNLOCK WING ${p.wings + 1}: ${cost.toLocaleString('en-US')} EXP`, () => this.act(buyWing(p), 'A NEW PLACE AT YOUR SIDE', purchase), {
        width: w - 30, height: 84, fontSize: 21, accent: 0x44556a, buy: p.exp >= cost, sound: quiet,
      }));
    }
    add(text(this, x + 24, y + 492, 'Wingmen fight, dodge and use their specials on their own. A higher Mk makes a better pilot.', 15, COLORS.uiDim).setWordWrapWidth(w - 40));
  }

  private buildSupply(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T, x: number, y: number): void {
    const p = this.profile;
    const w = 400;
    add(panel(this, x, y, w, 560));
    add(text(this, x + 24, y + 20, 'SUPPLY PACK', 28));
    add(text(this, x + 24, y + 58, 'Tap stock to pack (max 3); fire them in battle.', 15, COLORS.uiDim).setWordWrapWidth(w - 40));
    for (let i = 0; i < SUPPLY_SLOTS; i++) {
      const kind = p.supply[i];
      const sx = x + 70 + i * 130;
      const btn = new MetalButton(this, sx, y + 140, kind ? POWERUPS[kind].glyph : '+', () => {
        if (kind) this.act(unpackSupply(p, i), `${POWERUPS[kind].name.toUpperCase()} BACK IN STOCK`);
      }, { width: 110, height: 70, fontSize: 26, accent: kind ? POWERUPS[kind].color : 0x44556a });
      add(btn);
    }
    const kinds = (Object.keys(POWERUPS) as PowerUpKind[]).filter((k) => p.stock[k] > 0);
    if (kinds.length === 0) add(text(this, x + 24, y + 195, 'Pick some up in the Store, or catch them in battle.', 16, COLORS.uiDim).setWordWrapWidth(w - 40));
    kinds.slice(0, 6).forEach((k, i) => {
      const bx = x + 110 + (i % 2) * 190;
      const by = y + 208 + Math.floor(i / 2) * 52;
      add(new MetalButton(this, bx, by, `${POWERUPS[k].glyph} ×${p.stock[k]}`, () => this.act(packSupply(p, k), `${POWERUPS[k].name.toUpperCase()} PACKED`), {
        width: 170, height: 46, fontSize: 18, accent: POWERUPS[k].color,
      }));
    });
    const type = this.selected!.type;
    add(new MetalButton(this, x + w / 2, y + 402, `${SHIPS[type].name.toUpperCase()} SPECIALS  ${p.specials[type].loadout.length}/${LOADOUT_SIZE}`, () => {
      showSpecials(this, { profile: p, ship: type, shop: false, act: (r) => {
        (r.ok ? uiConfirm : uiDeny)();
        this.data_.store.save(p);
        this.build();
      } });
    }, { width: w - 40, height: 70, fontSize: 21, accent: SHIPS[type].color }));
    add(text(this, x + 24, y + 452, 'Specials have buttons of their own around FIRE. Alien Tech buys more in the Store.', 16, COLORS.uiDim).setWordWrapWidth(w - 44));
  }

  private launch(): void {
    const r = canLaunch(this.profile);
    if (!r.ok) {
      this.toast.show(r.reason, false);
      return;
    }
    this.data_.store.save(this.profile);
    this.input.enabled = false;
    samples.fadeStage();
    flyOut(this, () => this.scene.start('battle', { store: this.data_.store, profile: this.profile, flyIn: true }));
  }
}
