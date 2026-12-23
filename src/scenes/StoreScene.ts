/**
 * Store: ships (EXP), power-up packs (EXP) and specials (Alien Tech).
 * Bought ships land in the Fleet; power-ups go into stock for the supply pack.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { POWERUP_PRICE, SPECIALS } from '../config/economy';
import { POWERUPS, type PowerUpKind } from '../config/powerups';
import { SHIP_ORDER, SHIPS } from '../config/ships';
import { music } from '../audio/Music';
import { purchase } from '../audio/sounds';
import { buyPowerUp, buyShip, buySpecial, canBuyShip, type Result } from '../meta/fleet';
import { TEX } from '../render/textures';
import { showShipViewer } from '../ui/ShipViewer';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { MenuTutor } from '../tutorial/MenuTutor';
import { rankLine, StatsPanel } from '../ui/StatsPanel';
import { goTo, openDoors, panel, restartOnResize, text, title, Toast, type MenuData } from '../ui/screen';

type Tab = 'ships' | 'powerups' | 'specials';
export interface StoreData extends MenuData {
  tab?: Tab;
  /** Where Back goes (the Fleet when opened from there). */
  returnTo?: 'menu' | 'fleet';
  mode?: 'campaign' | 'endless';
  /** Passed through from a mid-level Fleet visit. */
  resume?: boolean;
}

const POWERUP_INFO: Record<PowerUpKind, string> = {
  armourPiercing: 'Shots ignore Juggernaut shields for 9 s.',
  explosive: 'Every shot bursts on impact for 8 s.',
  overcharge: '+60% damage and bigger shots for 7 s.',
  ricochet: 'Shots bounce to a second target for 9 s.',
  rapidFire: 'Fire almost twice as fast for 8 s.',
  repair: 'Instantly restores 35% hull.',
};

export class StoreScene extends Phaser.Scene {
  private data_!: StoreData;
  private backdrop!: HangarBackdrop;
  private stats!: StatsPanel;
  private toast!: Toast;
  private ui: Phaser.GameObjects.Container | null = null;
  private tab: Tab = 'ships';

  constructor() {
    super('store');
  }

  create(data: StoreData): void {
    this.data_ = data;
    this.ui = null;
    this.tab = data.tab ?? 'ships';
    this.backdrop = new HangarBackdrop(this, true);
    music.play('menu');
    title(this, 'STORE');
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
    this.build();
    MenuTutor.attach(this, 'store', data);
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
    const { store, profile } = this.data_;
    if (this.data_.returnTo === 'fleet') goTo(this, 'fleet', { store, profile, mode: this.data_.mode ?? 'campaign', resume: this.data_.resume });
    else goTo(this, 'menu', { store, profile });
  }

  private act(r: Result, msg: string): void {
    if (!r.ok) {
      this.toast.show(r.reason, false);
      return;
    }
    purchase();
    this.toast.show(msg, true, true);
    this.data_.store.save(this.data_.profile);
    this.stats.refresh();
    this.build();
  }

  private build(): void {
    this.ui?.destroy();
    this.ui = this.add.container(0, 0);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.ui!.add(o);
      return o;
    };
    const { width } = this.scale;
    const tabs: [Tab, string][] = [['ships', 'SHIPS'], ['powerups', 'POWER-UPS'], ['specials', 'SPECIALS']];
    tabs.forEach(([id, label], i) => {
      add(new MetalButton(this, width / 2 + (i - 1) * 330, 225, label, () => {
        this.tab = id;
        this.build();
      }, { width: 300, height: 66, fontSize: 24, accent: this.tab === id ? 0xffc21a : 0x44556a }));
    });
    if (this.tab === 'ships') this.ships(add);
    else if (this.tab === 'powerups') this.powerups(add);
    else this.specials(add);
  }

  private ships(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const p = this.data_.profile;
    const { width } = this.scale;
    const cw = 520;
    const ch = 360;
    SHIP_ORDER.forEach((id, i) => {
      const def = SHIPS[id];
      const x = width / 2 + ((i % 3) - 1) * (cw + 30) - cw / 2;
      const y = 285 + Math.floor(i / 3) * (ch + 18);
      add(panel(this, x, y, cw, ch, def.color));
      add(this.add.image(x + 115, y + 140, TEX.glow).setTint(def.color).setAlpha(0.3).setDisplaySize(270, 270));
      const art = add(this.add.image(x + 115, y + 140, TEX.ship(id, 0)).setDisplaySize(235, 235).setInteractive({ useHandCursor: true }));
      art.on('pointerup', () => showShipViewer(this, id, 0, def.name.toUpperCase()));
      add(text(this, x + 115, y + 262, 'TAP TO VIEW', 13, COLORS.uiDim).setOrigin(0.5));
      const hex = `#${def.color.toString(16).padStart(6, '0')}`;
      add(text(this, x + 235, y + 24, def.name.toUpperCase(), 32, hex));
      add(text(this, x + 235, y + 66, def.role.toUpperCase(), 18, COLORS.uiDim));
      add(text(this, x + 235, y + 100, `HULL ${def.hull}  ·  SPEED ${def.speed}`, 16));
      add(text(this, x + 235, y + 128, def.heavy.name.toUpperCase(), 16, COLORS.warn));
      add(text(this, x + 235, y + 156, def.signature, 14, COLORS.uiDim).setWordWrapWidth(cw - 255));
      const owned = p.fleet.filter((s) => s.type === id).length;
      if (owned > 0) add(text(this, x + 24, y + 22, `OWNED ×${owned}`, 16, COLORS.comm));
      const can = canBuyShip(p, id);
      add(new MetalButton(this, x + cw / 2, y + ch - 50, def.price === 0 ? (owned > 0 ? 'FREE: ONE AT A TIME' : 'CLAIM FREE') : `BUY ${def.price} EXP`, () => {
        this.act(buyShip(p, id), `${def.name.toUpperCase()} JOINS YOUR FLEET`);
      }, { width: cw - 60, height: 64, fontSize: 22, accent: can.ok ? 0xffc21a : 0x44556a }));
    });
  }

  private powerups(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const p = this.data_.profile;
    const { width } = this.scale;
    const cw = 520;
    const ch = 300;
    (Object.keys(POWERUPS) as PowerUpKind[]).forEach((k, i) => {
      const def = POWERUPS[k];
      const x = width / 2 + ((i % 3) - 1) * (cw + 30) - cw / 2;
      const y = 300 + Math.floor(i / 3) * (ch + 30);
      add(panel(this, x, y, cw, ch, def.color));
      add(this.add.image(x + 90, y + 110, TEX.capsule).setTint(def.color).setDisplaySize(110, 110));
      add(text(this, x + 90, y + 110, def.glyph, 30, '#ffffff').setOrigin(0.5));
      add(text(this, x + 180, y + 30, def.name.toUpperCase(), 26));
      add(text(this, x + 180, y + 76, POWERUP_INFO[k], 17, COLORS.uiDim).setWordWrapWidth(cw - 200));
      add(text(this, x + 180, y + 160, `IN STOCK: ${p.stock[k]}`, 18, COLORS.comm));
      add(new MetalButton(this, x + cw / 2, y + ch - 46, `BUY ${POWERUP_PRICE[k]} EXP`, () => {
        this.act(buyPowerUp(p, k), `${def.name.toUpperCase()} +1`);
      }, { width: cw - 60, height: 60, fontSize: 22, accent: p.exp >= POWERUP_PRICE[k] ? 0xffc21a : 0x44556a }));
    });
    add(text(this, width / 2, 960, 'Pack up to 3 power-ups per level in the Fleet screen. Unused ones stay packed.', 20, COLORS.uiDim).setOrigin(0.5));
  }

  private specials(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const p = this.data_.profile;
    const { width } = this.scale;
    const def = SPECIALS.berserk;
    const x = width / 2 - 450;
    const y = 300;
    add(panel(this, x, y, 900, 420, 0xff2040));
    add(text(this, x + 40, y + 36, def.name.toUpperCase(), 40, '#ff5a70'));
    add(text(this, x + 40, y + 100, def.blurb, 22, COLORS.uiText).setWordWrapWidth(820).setLineSpacing(6));
    add(text(this, x + 40, y + 200, 'Bosses are immune. Up to 3 aliens can be berserk at once. Switch it on or off in Fleet.', 18, COLORS.uiDim).setWordWrapWidth(820));
    add(new MetalButton(this, width / 2, y + 340, p.berserkOwned ? 'OWNED' : `BUY ${def.tech} ALIEN TECH`, () => {
      this.act(buySpecial(p, 'berserk'), 'BERSERK ROUNDS UNLOCKED');
    }, { width: 500, height: 76, fontSize: 26, accent: p.berserkOwned ? 0x44556a : p.tech >= def.tech ? 0xffc21a : 0x44556a }));
    add(text(this, width / 2, 790, 'More specials arrive in later builds.', 20, COLORS.uiDim).setOrigin(0.5));
  }
}
