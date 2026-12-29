/**
 * Main menu: the pilot's ship on the hangar floor, engines idling, and one big
 * LAUNCH. One tap starts the next level with the last lineup; everything else is
 * smaller and out of the way. Above LAUNCH: what waits out there, what would
 * help most (or the nearest thing worth having), and three orders to pick one from.
 *
 * For a brand-new pilot LAUNCH starts the story, and there is nothing to read.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { music } from '../audio/Music';
import { samples } from '../audio/Samples';
import { launch as launchSound } from '../audio/sounds';
import type { ShipId } from '../config/ships';
import { findShip, readyToFly } from '../meta/fleet';
import { newShipAffordable, nextStep } from '../meta/advice';
import { ahead, closestGoal } from '../meta/goals';
import { pickOrder } from '../meta/orders';
import { host } from '../platform/host';
import { callsign, cleanName, defaultCallsign } from '../platform/pilot';
import { isNewcomer } from '../platform/profile';
import { loadShipModel } from '../render/ship3d/ShipModel';
import { TEX } from '../render/textures';
import { ACTS, actTitle } from '../story/acts';
import { MISSIONS, storyWaits } from '../story/missions';
import { showAdvice } from '../ui/AdviceCard';
import { GlitchTitle } from '../ui/GlitchTitle';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { HangarShip } from '../ui/HangarShip';
import { MetalButton } from '../ui/MetalButton';
import { pickMission } from '../ui/MissionPicker';
import { MenuTutor } from '../tutorial/MenuTutor';
import { rankLine, StatsPanel } from '../ui/StatsPanel';
import { OrderPicker, ORDERS_HEIGHT } from '../ui/OrderPicker';
import { RenameOverlay } from '../ui/RenameOverlay';
import { goTo, openDoors, restartOnResize, text, type MenuData } from '../ui/screen';

/** First arrival after the title reveal: the menu rises slowly out of black. */
const FADE_IN = 3000;
const SONG_SWELL_SECONDS = 4;
/** Nothing else on the screen comes close to it. */
const LAUNCH = { width: 640, height: 168 } as const;
/** Free floor between the buttons on the left and LAUNCH on the right, from each edge of the screen. */
const ROOM = { left: 345, right: 712 } as const;
/** The widest a ship may stand. */
const SHIP_ROOM = 860;
/** She keeps this much on a narrow screen, even if a wing goes behind the glass. */
const SHIP_LEAST = 640;

/** The ship at the head of the pilot's lineup. */
function lead(p: MenuData['profile']): { type: ShipId; tier: number } {
  const ship = findShip(p, p.lineup.lead);
  return { type: ship?.type ?? 'falcon', tier: ship?.tier ?? 0 };
}

export class MenuScene extends Phaser.Scene {
  private backdrop!: HangarBackdrop;
  private ship!: HangarShip;
  /** Everything but the hangar and the ship: gone when she launches. */
  private hangarSize = 0;
  private stats: StatsPanel | null = null;

  constructor() {
    super('menu');
  }

  preload(): void {
    const { profile } = this.scene.settings.data as unknown as MenuData;
    const { type, tier } = lead(profile);
    loadShipModel(this, type, tier);
  }

  create({ reveal, ...data }: MenuData & { reveal?: boolean }): void {
    const { width, height } = this.scale;
    const p = data.profile;
    this.backdrop = new HangarBackdrop(this);
    const from = width * 0.07 + ROOM.left;
    const to = width - ROOM.right;
    const x = this.backdrop.runway;
    const { type, tier } = lead(p);
    this.ship = new HangarShip(this, x, Phaser.Math.Clamp(2 * Math.min(to - x, x - from), SHIP_LEAST, SHIP_ROOM), type, tier);
    this.hangarSize = this.children.length;
    music.play('menu', reveal ? SONG_SWELL_SECONDS : undefined);

    const newcomer = isNewcomer(p);
    const start = () => {
      if (!newcomer) this.introduce(data, () => MenuTutor.attach(this, 'menu', data));
    };
    const logo = new GlitchTitle(this, width * 0.07, height * 0.1, 96);
    this.stats = newcomer ? null : new StatsPanel(this, {
      x: width - 460, width: 800, delay: reveal ? FADE_IN + 900 : 900,
      rank: () => p.skill.rank,
      lines: () => [
        { label: 'PILOT', value: callsign(p.pilot) },
        rankLine(p.skill.rank),
        { label: 'LEVEL', value: `${p.level}` },
        { label: 'EXP', value: p.exp.toLocaleString('en-US') },
        { label: 'TECH', value: `◆ ${p.tech}` },
      ],
    });

    this.buildLaunch(data, newcomer);
    this.buildSide(data, newcomer);
    text(this, 40, height - 24, 'v0.21.0  ·  ELFINMAPLE ENTERTAINMENT', 15, COLORS.uiDim).setOrigin(0, 0.5);

    if (reveal) {
      this.input.enabled = false;
      const black = this.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setDepth(2000);
      this.tweens.add({
        targets: black, alpha: 0, duration: FADE_IN, ease: 'Sine.easeInOut',
        onComplete: () => {
          black.destroy();
          this.input.enabled = true;
          logo.powerOn(150);
          start();
        },
      });
    } else {
      openDoors(this);
      logo.powerOn(650);
      start();
    }
    restartOnResize(this, data);
  }

  override update(time: number, delta: number): void {
    this.backdrop.update(time, delta / 1000);
    this.ship.update(time, Math.min(0.05, delta / 1000), this.backdrop.view);
  }

  /** LAUNCH, and the reasons to press it. */
  private buildLaunch(data: MenuData, newcomer: boolean): void {
    const { width, height } = this.scale;
    const p = data.profile;
    const w = LAUNCH.width;
    const x = width - w / 2 - 50;
    const y = height - LAUNCH.height / 2 - 44;
    const top = y - LAUNCH.height / 2;
    const left = x - w / 2;
    // Dark glass behind the lines: the hangar is a busy place to read in front of.
    const advice = newcomer ? null : nextStep(p);
    const lines = advice ? 172 : 106;
    const h = newcomer ? 60 : ORDERS_HEIGHT + lines + 18;
    this.add.rectangle(left - 16, top - h, w + 32, h + LAUNCH.height + 14, 0x04060d, 0.62).setOrigin(0);
    const glow = this.add.image(x, y, TEX.glow).setTint(0xffc21a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(w * 1.5, LAUNCH.height * 2.3).setAlpha(0.22);
    this.tweens.add({ targets: glow, alpha: 0.42, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    new MetalButton(this, x, y, 'LAUNCH', () => (newcomer ? this.playStory(data) : this.launch(data)), { ...LAUNCH, fontSize: 76, accent: 0xffc21a, sound: launchSound });

    if (newcomer) {
      text(this, left + 8, top - 30, actTitle(ACTS[0]!), 30, COLORS.comm).setOrigin(0, 0.5);
      return;
    }
    text(this, left + 8, top - lines + 36, ahead(p), 34, COLORS.warn).setOrigin(0, 0.5);
    if (advice) {
      new MetalButton(this, x, top - 56, advice.short, () => showAdvice(this, advice, {
        profile: p, depth: 950,
        onDone: () => {
          data.store.save(p);
          // The hangar shows the new ship once the card is gone.
          this.time.delayedCall(700, () => goTo(this, 'menu', data));
        },
      }), { width: w, height: 98, fontSize: 29, buy: true });
    } else {
      text(this, left + 8, top - 28, closestGoal(p) ?? `GOOD HUNTING, ${callsign(p.pilot)}`, 22, COLORS.comm).setOrigin(0, 0.5);
    }
    new OrderPicker(this, left, top - lines - ORDERS_HEIGHT, w, p.orders.offer, p.orders.pick, (id) => {
      pickOrder(p, id);
      data.store.save(p);
    });
  }

  private buildSide(data: MenuData, newcomer: boolean): void {
    const { width, height } = this.scale;
    const x = width * 0.07 + 165;
    let y = height * 0.36;
    const p = data.profile;
    const hint = nextStep(p);
    const item = (label: string, onClick: () => void, accent: number, badge = false) => {
      new MetalButton(this, x, y, label, onClick, { width: 330, height: 74, fontSize: 27, accent });
      if (badge) this.badge(x + 150, y - 28);
      y += 90;
    };
    if (!newcomer) {
      item('FLEET', () => goTo(this, 'fleet', data), 0x38e8ff, hint?.place === 'fleet');
      item('STORE', () => goTo(this, 'store', data), 0x3dffc5, hint?.place === 'store' || newShipAffordable(p));
      item('STORY', () => pickMission(this, p.story.completed, 950, (i) => this.playStory(data, i)), 0xff9a3c, p.story.completed > 0 && storyWaits(p.story.completed));
    }
    // The rest is there when it is needed.
    const small: [string, () => void][] = [
      ['SETTINGS', () => goTo(this, 'settings', data)],
      ['HOW TO PLAY', () => goTo(this, 'info', { ...data, page: 'howto' })],
      ['CREDITS', () => goTo(this, 'info', { ...data, page: 'credits' })],
    ];
    if (host()) small.push(['EXIT', () => host()?.exit()]);
    small.forEach(([label, onClick], i) => new MetalButton(this, 40 + 95 + i * 202, height - 84, label, onClick, { width: 190, height: 56, fontSize: 18, accent: 0x44556a }));
  }

  /** Something to be had behind this button. */
  private badge(x: number, y: number): void {
    const dot = this.add.container(x, y, [
      this.add.image(0, 0, TEX.glow).setTint(0xffc21a).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(110, 110),
      this.add.image(0, 0, TEX.badge).setDisplaySize(60, 61),
    ]);
    this.tweens.add({ targets: dot, scale: 1.18, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Straight from the hangar floor into the fight, no doors in between. */
  private launch({ store, profile }: MenuData): void {
    // Over every button: from here on a tap only hurries her.
    const { width, height } = this.scale;
    this.add.zone(0, 0, width, height).setOrigin(0).setDepth(3000).setInteractive().on('pointerdown', () => this.ship.hurry());
    readyToFly(profile);
    store.save(profile);
    samples.fadeStage();
    this.tweens.add({ targets: this.children.list.slice(this.hangarSize).filter((o) => o.type !== 'Zone'), alpha: 0, duration: 420, ease: 'Quad.easeIn' });
    this.ship.launch(() => this.scene.start('battle', { store, profile, flyIn: true }));
  }

  /** No blast doors here: the menu sinks into the dark the story opens on. */
  private playStory({ store, profile }: MenuData, index = 0): void {
    this.input.enabled = false;
    music.play(null);
    this.cameras.main.fadeOut(1400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(MISSIONS[index]!.scene, { store, profile }));
  }

  /** Asks a pilot from before the story for a name, once. SKIP gives them a callsign; Settings can change it later. */
  private introduce({ store, profile: { pilot }, profile }: MenuData, next: () => void): void {
    if (pilot.name !== null) {
      next();
      return;
    }
    this.time.delayedCall(700, () => {
      new RenameOverlay(this, '', (typed) => {
        pilot.name = cleanName(typed ?? '') ?? defaultCallsign(pilot);
        store.save(profile);
        this.stats?.refresh();
        next();
      }, { title: 'WHAT DO WE CALL YOU, PILOT?', cancel: 'SKIP' });
    });
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }
}
