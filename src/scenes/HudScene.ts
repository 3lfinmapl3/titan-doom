/**
 * HudScene: screen-space layer over the battle.
 *
 * Owns the touch controls (joystick, FIRE, COMMAND, SEND BACK, packed
 * power-ups), the readouts
 * (hull, revives, power-ups, level/wave, rank, Alien Tech), the comm panel,
 * edge pointers, the SIGNAL LOST countdown, and every overlay: pause and
 * settings, the pre-boss break (ADVANCE), the ship-down decision, and the
 * results / failure screens behind the hangar doors.
 *
 * Reads the world through the BattleSession and changes it only through the
 * World's command methods and session methods.
 */
import Phaser from 'phaser';
import { MODE_ORDER, MODES } from '../config/difficulty';
import { COLORS, FONT, HUD_DEPTH } from '../config/display';
import { repairCost } from '../config/economy';
import { POWERUPS } from '../config/powerups';
import { REVIVE_TECH_COST } from '../config/squad';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { FireButton } from '../input/FireButton';
import { VirtualJoystick } from '../input/VirtualJoystick';
import { findShip, repair } from '../meta/fleet';
import { CommandMenu } from '../ui/CommandMenu';
import { CommPanel } from '../ui/CommPanel';
import { Doors } from '../ui/Doors';
import { EdgePointers } from '../ui/EdgePointers';
import { MetalButton } from '../ui/MetalButton';
import { openDoors } from '../ui/screen';
import type { World } from '../sim/World';
import { BattleTutor } from '../tutorial/BattleTutor';
import { DONE, nextStep, TRAINING_STEP } from '../tutorial/steps';
import type { BattleSession } from './BattleSession';

type OverlayKind = 'pause' | 'decision' | 'results' | 'failed';

export class HudScene extends Phaser.Scene {
  private session!: BattleSession;
  private joystick!: VirtualJoystick;
  private fire!: FireButton;
  private command!: CommandMenu;
  private comm!: CommPanel;
  private pointers!: EdgePointers;
  private hull!: Phaser.GameObjects.Graphics;
  private shipLabel!: Phaser.GameObjects.Text;
  private statusLabel!: Phaser.GameObjects.Text;
  private buffLabel!: Phaser.GameObjects.Text;
  private levelLabel!: Phaser.GameObjects.Text;
  private signalText!: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Text;
  private advanceBtn: MetalButton | null = null;
  private fleetBtn: MetalButton | null = null;
  private overlay: Phaser.GameObjects.Container | null = null;
  private overlayKind: OverlayKind | null = null;
  private doors: Doors | null = null;
  private failLatch = 0;
  private supplyButtons: MetalButton[] = [];
  private tutor: BattleTutor | null = null;
  private supplyShown = -1;

  constructor() {
    super('hud');
  }

  create(session: BattleSession): void {
    this.session = session;
    this.overlay = null;
    this.overlayKind = null;
    this.advanceBtn = null;
    this.fleetBtn = null;
    this.doors = null;
    this.failLatch = 0;
    this.supplyButtons = [];
    this.supplyShown = -1;
    this.input.addPointer(3);
    const world = session.world;

    this.pointers = new EdgePointers(this, HUD_DEPTH.pointers);
    this.joystick = new VirtualJoystick(this, HUD_DEPTH.controls);
    this.fire = new FireButton(this, HUD_DEPTH.controls, () => ({
      charge: world.player.charge, cooldown: Math.max(0, world.player.heavyCooldown), name: world.player.def.heavy.name,
    }));
    this.command = new CommandMenu(this, world, HUD_DEPTH.controls);
    session.input.add(this.joystick);
    session.input.add(this.fire);

    const text = (size: number, color: string = COLORS.uiText) => this.add.text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, color }).setDepth(HUD_DEPTH.panels);
    this.hull = this.add.graphics().setDepth(HUD_DEPTH.panels);
    this.shipLabel = text(24);
    this.statusLabel = text(18, COLORS.uiDim);
    this.buffLabel = text(20, COLORS.warn);
    this.levelLabel = text(24).setOrigin(1, 0).setAlign('right');
    this.signalText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '64px', color: COLORS.warn, align: 'center' })
      .setOrigin(0.5).setDepth(HUD_DEPTH.overlay).setVisible(false);
    this.pauseBtn = this.add.text(0, 0, 'II', { fontFamily: FONT, fontSize: '44px', color: COLORS.uiText })
      .setOrigin(0.5).setDepth(HUD_DEPTH.controls).setPadding(24).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerup', () => this.openPause());

    this.comm = new CommPanel(this, HUD_DEPTH.panels);
    const bus = world.bus;
    const offs = [
      bus.on('comm', (m) => this.comm.say(m.text, m.priority === 'alert')),
      bus.on('levelComplete', () => this.time.delayedCall(200, () => (world.endless ? this.endlessCleared() : this.showResults()))),
    ];
    this.events.once('shutdown', () => offs.forEach((off) => off()));
    this.input.keyboard?.on('keydown-ESC', () => (this.overlayKind === 'pause' ? this.closePause() : this.openPause()));

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
    this.layout();
    openDoors(this);
    this.startTutor();
  }

  /** The Commander: training range on the recruit's first launch, the squad lesson once they have a wingman. */
  private startTutor(): void {
    const { world, profile, store } = this.session;
    this.tutor = null;
    const t = profile.tutorial;
    const skipAll = () => {
      profile.tutorial = { step: DONE, squadLesson: true };
      store.save(profile);
    };
    if (world.training) {
      this.tutor = new BattleTutor(this, world, 'training', () => undefined, skipAll);
    } else if (t.step === DONE && !t.squadLesson && world.ships.length > 1) {
      this.tutor = new BattleTutor(this, world, 'squad', () => {
        t.squadLesson = true;
        store.save(profile);
      }, skipAll);
    }
    this.events.once('shutdown', () => this.tutor?.destroy());
  }

  /** Called by the platform layer when the app is backgrounded. */
  pauseFromSystem(): void {
    if (!this.overlay) this.openPause();
  }

  /** Android back button. Returns 'exit' only when there's nothing left to close. */
  handleBack(): 'exit' | 'handled' {
    if (this.overlayKind === 'pause') this.closePause();
    else if (!this.overlay) this.openPause();
    else if (this.overlayKind === 'failed' || this.overlayKind === 'results') this.session.leave('menu');
    return 'handled';
  }

  override update(time: number, deltaMs: number): void {
    const t = time / 1000;
    const dt = deltaMs / 1000;
    const { world, camera } = this.session;
    const { width, height } = this.scale;

    this.comm.update(dt);
    if (!this.session.paused && !this.overlay) this.tutor?.update(dt);
    this.fire.update(t);
    this.command.update(t);
    this.pointers.draw(world, camera.worldView, width, height);
    this.drawReadouts();
    this.syncSupply();

    const s = world.signal.secondsLeft;
    this.signalText.setVisible(s !== null && world.outcome === 'running');
    if (s !== null) this.signalText.setText(`SIGNAL LOST IN ${Math.ceil(s)}\nRETURN TO COMMS RANGE`);

    // Phase-driven UI.
    this.toggleAdvance(world.level.phase === 'break');
    if (world.revive.decision && !this.overlay) this.showDecision();
    if (world.outcome === 'lost' && this.overlayKind !== 'failed') {
      this.failLatch += dt;
      if (this.failLatch > 0.9) this.showFailed();
    }
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.joystick.layout(width, height);
    this.fire.layout(width, height);
    this.command.layout(width, height);
    this.comm.layout(width);
    this.shipLabel.setPosition(40, 26);
    this.statusLabel.setPosition(40, 98);
    this.buffLabel.setPosition(40, 126);
    this.levelLabel.setPosition(width - 120, 26);
    this.pauseBtn.setPosition(width - 60, 52);
    this.signalText.setPosition(width / 2, height * 0.38);
    this.advanceBtn?.setPosition(width / 2 + 210, height - 120);
    this.fleetBtn?.setPosition(width / 2 - 210, height - 120);
    this.supplyShown = -1;
    this.overlay?.setPosition(width / 2, height / 2);
  }

  private drawReadouts(): void {
    const w = this.session.world;
    const p = w.player;
    const g = this.hull;
    const k = Phaser.Math.Clamp(p.hull / p.maxHull, 0, 1);
    const barW = 380;
    g.clear();
    g.fillStyle(0x000000, 0.5).fillRoundedRect(40, 64, barW, 22, 6);
    g.fillStyle(k > 0.3 ? COLORS.hullGood : COLORS.hullLow, 0.95).fillRoundedRect(42, 66, (barW - 4) * k, 18, 5);
    g.lineStyle(2, 0xbfeaff, 0.6).strokeRoundedRect(40, 64, barW, 22, 6);

    this.shipLabel.setText(`${p.def.name.toUpperCase()}  ·  ${p.def.role.toUpperCase()}`);
    const revives = w.revive.freeLeft > 0 ? `REVIVES ${w.revive.freeLeft}` : 'NO FREE REVIVES';
    this.statusLabel.setText(`${revives}   ·   ALIEN TECH ${Math.floor(w.tech)}`);
    const buffs = [...w.buffs].map(([kind, secs]) => `${POWERUPS[kind].glyph} ${Math.ceil(secs)}s`).join('   ');
    this.buffLabel.setText(buffs);

    const totalWaves = w.level.waves + (w.level.boss ? 1 : 0);
    const rank = w.director.rank.label.toUpperCase();
    this.levelLabel.setText(`LEVEL ${w.level.number}  ·  WAVE ${Math.min(w.wave.number, totalWaves)}/${totalWaves}\n${rank}`);
  }

  // ---------------------------------------------------------------- packed power-ups

  /** One button per packed power-up, stacked above FIRE. Rebuilt when the pack changes. */
  private syncSupply(): void {
    const w = this.session.world;
    const key = w.supply.length * 10 + (w.player.status === 'active' ? 1 : 0);
    if (key === this.supplyShown) return;
    this.supplyShown = key;
    this.supplyButtons.forEach((b) => b.destroy());
    this.supplyButtons = [];
    const { width, height } = this.scale;
    const fireX = width - Math.max(230, width * 0.11);
    w.supply.forEach((kind, i) => {
      const def = POWERUPS[kind];
      const b = new MetalButton(this, fireX - 120 + i * 120, height - 470, def.glyph, () => {
        if (!w.useSupply(i)) return;
        this.comm.say(`${def.name.toUpperCase()} ENGAGED`, false);
      }, { width: 104, height: 70, fontSize: 26, accent: def.color });
      b.setDepth(HUD_DEPTH.controls);
      this.supplyButtons.push(b);
    });
  }

  // ---------------------------------------------------------------- break / ADVANCE

  private toggleAdvance(show: boolean): void {
    if (show && !this.advanceBtn) {
      const { width, height } = this.scale;
      this.advanceBtn = new MetalButton(this, width / 2 + 210, height - 120, 'ADVANCE', () => this.session.world.advance(), { accent: 0xffc21a, width: 380 });
      this.advanceBtn.setDepth(HUD_DEPTH.controls + 1);
      this.tweens.add({ targets: this.advanceBtn, scale: { from: 0.94, to: 1.04 }, yoyo: true, repeat: -1, duration: 700 });
      this.fleetBtn = new MetalButton(this, width / 2 - 210, height - 120, 'FLEET', () => this.session.openFleet(), { accent: 0x38e8ff, width: 380 });
      this.fleetBtn.setDepth(HUD_DEPTH.controls + 1);
      this.comm.say('BOSS AHEAD. REFIT IN FLEET OR ADVANCE WHEN READY.', true);
    } else if (!show && this.advanceBtn) {
      this.advanceBtn.destroy();
      this.advanceBtn = null;
      this.fleetBtn?.destroy();
      this.fleetBtn = null;
    }
  }

  // ---------------------------------------------------------------- pause & settings

  private openPause(): void {
    if (this.overlay) return;
    this.session.setPaused(true);
    this.buildPause();
  }

  private buildPause(): void {
    const { profile, store, world } = this.session;
    const s = profile.settings;
    const mode = MODES[s.mode];
    const save = () => store.save(profile);
    const rebuild = () => {
      this.hideOverlay();
      this.buildPause();
    };
    const onOff = (v: boolean) => (v ? 'ON' : 'OFF');

    const left = -250;
    const right = 250;
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.text(0, -330, 'PAUSED', { fontFamily: FONT, fontSize: '64px', color: COLORS.uiText }).setOrigin(0.5),
      new MetalButton(this, left, -200, 'RESUME', () => this.closePause(), { width: 440, accent: 0xffc21a }),
      new MetalButton(this, left, -100, 'RESTART LEVEL', () => this.session.restart(), { width: 440 }),
      new MetalButton(this, left, 0, 'EXIT TO FLEET', () => this.session.leave('fleet'), { width: 440, fontSize: 26 }),
      new MetalButton(this, left, 100, 'EXIT TO MENU', () => this.session.leave('menu'), { width: 440, fontSize: 26, accent: 0x44556a }),
      new MetalButton(this, right, -200, `DIFFICULTY: ${mode.name.toUpperCase()}`, () => {
        s.mode = MODE_ORDER[(MODE_ORDER.indexOf(s.mode) + 1) % MODE_ORDER.length]!;
        world.director.setMode(s.mode);
        save();
        rebuild();
      }, { width: 440, fontSize: 24, accent: 0xffc21a }),
      new MetalButton(this, right, -100, `EMERGENCY CALLS: ${mode.emergency === 'never' ? 'OFF' : mode.emergencyToggle ? onOff(s.emergencyCalls) : 'ALWAYS'}`, () => {
        if (!mode.emergencyToggle) return;
        s.emergencyCalls = !s.emergencyCalls;
        world.emergencyCalls = s.emergencyCalls;
        save();
        rebuild();
      }, { width: 440, fontSize: 22 }),
      new MetalButton(this, right, 0, `KILL CAM: ${onOff(s.killCam)}`, () => {
        s.killCam = !s.killCam;
        save();
        rebuild();
      }, { width: 440, fontSize: 24 }),
      new MetalButton(this, right, 100, `HIT-STOP: ${onOff(s.hitStop)}`, () => {
        s.hitStop = !s.hitStop;
        save();
        rebuild();
      }, { width: 440, fontSize: 24 }),
      new MetalButton(this, right, 200, `SCREEN SHAKE: ${onOff(s.screenShake)}`, () => {
        s.screenShake = !s.screenShake;
        save();
        this.session.restart();
      }, { width: 440, fontSize: 24 }),
    ];
    items.push(this.add.text(0, 300, `${mode.name}: ${mode.blurb}   Leaving mid-level forfeits that level's rewards.`, {
      fontFamily: FONT, fontSize: '17px', color: COLORS.uiDim, align: 'center', wordWrap: { width: 1100 },
    }).setOrigin(0.5));
    this.showOverlay('pause', items);
  }

  private closePause(): void {
    if (this.overlayKind !== 'pause') return;
    this.hideOverlay();
    this.session.setPaused(false);
  }

  // ---------------------------------------------------------------- ship down

  private showDecision(): void {
    const w = this.session.world;
    const d = w.revive.decision;
    if (!d) return;
    const take = d.takeoverId !== null ? w.ships.find((s) => s.id === d.takeoverId) : null;
    const choose = (c: 'pay' | 'takeover' | 'abort') => {
      w.resolveDecision(c);
      this.hideOverlay();
    };
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.text(0, -220, 'SHIP DOWN', { fontFamily: FONT, fontSize: '72px', color: '#ff5466' }).setOrigin(0.5),
      this.add.text(0, -140, 'No free revives left this level.', { fontFamily: FONT, fontSize: '26px', color: COLORS.uiText }).setOrigin(0.5),
    ];
    let y = -40;
    if (d.canPay) {
      items.push(new MetalButton(this, 0, y, `REVIVE: ${REVIVE_TECH_COST} ALIEN TECH`, () => choose('pay'), { width: 520, accent: 0x3dffc5 }));
      y += 100;
    }
    if (take) {
      items.push(new MetalButton(this, 0, y, `TAKE OVER ${take.def.name.toUpperCase()}`, () => choose('takeover'), { width: 520, accent: take.def.color }));
      y += 100;
    }
    items.push(new MetalButton(this, 0, y, 'ABORT MISSION', () => choose('abort'), { width: 520, accent: 0xff5466 }));
    this.showOverlay('decision', items);
  }

  // ---------------------------------------------------------------- results

  private statLines(): string {
    const s = this.session.world.stats;
    const acc = s.shotsFired > 0 ? Math.round((Math.min(s.shotsHit, s.shotsFired) / s.shotsFired) * 100) : 0;
    return [
      `KILLS  ${s.kills}`,
      `ACCURACY  ${acc}%`,
      `BEST MULTI-KILL  ${s.bestMultiKill}`,
      `DAMAGE TAKEN  ${Math.round(s.damageTaken)}`,
      `SHIPS LOST  ${s.shipsLost}`,
      `EXP  +${s.expEarned}`,
      `ALIEN TECH  ${s.techEarned >= 0 ? '+' : ''}${s.techEarned}`,
    ].join('\n');
  }

  private stars(): number {
    const w = this.session.world;
    const hull = w.player.hull / w.player.maxHull;
    if (w.stats.revivesUsed === 0 && w.stats.shipsLost === 0 && hull > 0.5) return 3;
    if (w.stats.revivesUsed <= 1 && w.stats.shipsLost === 0) return 2;
    return 1;
  }

  /** Wrecked ships in this battle that the profile still owns, with their repair price. */
  private wreckedShips(): { ship: World['ships'][number]; cost: number }[] {
    const { world, profile } = this.session;
    return world.ships
      .filter((s) => s.status === 'wrecked' && findShip(profile, s.fleetUid))
      .map((s) => ({ ship: s, cost: repairCost(s.def.id) }));
  }

  /** Pays for every wreck it can afford; repaired ships are ready to fly again. */
  private quickRepair(): number {
    const { profile, store } = this.session;
    let fixed = 0;
    for (const { ship } of this.wreckedShips()) {
      const owned = findShip(profile, ship.fleetUid);
      if (!owned) continue;
      owned.wrecked = true;
      if (!repair(profile, owned).ok) continue;
      ship.status = ship === this.session.world.player ? ship.status : 'docked';
      ship.hull = ship.maxHull;
      fixed++;
    }
    store.save(profile);
    return fixed;
  }

  private showResults(): void {
    if (this.overlay) this.hideOverlay();
    if (this.session.world.training) {
      this.showTrainingDone();
      return;
    }
    music.play(null);
    sfx.victorySting();
    this.closeWithDoors(() => {
      const { world, profile } = this.session;
      const level = world.level.number;
      const wrecked = this.wreckedShips();
      const cost = wrecked.reduce((t, w) => t + w.cost, 0);
      const stars = '★'.repeat(this.stars()) + '☆'.repeat(3 - this.stars());
      const items: Phaser.GameObjects.GameObject[] = [
        this.add.text(0, -330, `LEVEL ${level} CLEARED`, { fontFamily: FONT, fontSize: '64px', color: '#7dffb0' }).setOrigin(0.5),
        this.add.text(0, -255, stars, { fontFamily: FONT, fontSize: '56px', color: COLORS.warn }).setOrigin(0.5),
        this.add.text(-80, -190, this.statLines(), { fontFamily: FONT, fontSize: '26px', color: COLORS.uiText, lineSpacing: 8 }).setOrigin(1, 0),
        this.add.text(40, -190, `PILOT RANK\n${world.director.rank.label.toUpperCase()}\n\nTOTAL EXP  ${profile.exp}\nALIEN TECH  ${profile.tech}`, {
          fontFamily: FONT, fontSize: '26px', color: COLORS.uiText, lineSpacing: 8,
        }),
        new MetalButton(this, -480, 290, 'EXIT TO MENU', () => this.session.leave('menu'), { width: 300, fontSize: 22, accent: 0x44556a }),
        new MetalButton(this, -160, 290, 'FLEET', () => this.session.leave('fleet'), { width: 300, fontSize: 24, accent: 0x38e8ff }),
        new MetalButton(this, 160, 290, wrecked.length ? `REPAIR ${cost} EXP` : 'FLEET READY', () => {
          if (!wrecked.length) return;
          if (this.quickRepair() === 0) {
            this.comm.say('NOT ENOUGH EXP FOR REPAIRS', true);
            return;
          }
          sfx.purchase();
          this.hideOverlay();
          this.overlayKind = null;
          this.showResultsPanelOnly();
        }, { width: 300, fontSize: 20, accent: 0x3dffc5 }),
        new MetalButton(this, 480, 290, 'ADVANCE', () => this.advanceFromResults(), { width: 300, accent: 0xffc21a }),
      ];
      this.showOverlay('results', items, false);
    });
  }

  /** End of the training range: straight back to the Fleet with the Commander's debrief. */
  private showTrainingDone(): void {
    music.play(null);
    sfx.victorySting();
    this.tutor?.destroy();
    this.tutor = null;
    this.closeWithDoors(() => {
      const { profile, store } = this.session;
      const items: Phaser.GameObjects.GameObject[] = [
        this.add.text(0, -300, 'TRAINING COMPLETE', { fontFamily: FONT, fontSize: '64px', color: '#7dffb0' }).setOrigin(0.5),
        this.add.text(0, -190, this.statLines(), { fontFamily: FONT, fontSize: '26px', color: COLORS.uiText, align: 'center', lineSpacing: 8 }).setOrigin(0.5, 0),
        new MetalButton(this, 0, 290, 'CONTINUE', () => {
          if (profile.tutorial.step === TRAINING_STEP) profile.tutorial.step = nextStep(TRAINING_STEP);
          store.save(profile);
          this.session.leave('fleet');
        }, { width: 400, accent: 0xffc21a }),
      ];
      this.showOverlay('results', items, false);
    });
  }

  /** Endless: no doors between levels, just a banner and straight on. */
  private endlessCleared(): void {
    const { width, height } = this.scale;
    const w = this.session.world;
    sfx.victorySting();
    const banner = this.add.text(width / 2, height * 0.32, `SECTOR ${w.level.number} CLEARED\n+${w.stats.expEarned} EXP`, {
      fontFamily: FONT, fontSize: '64px', color: '#7dffb0', align: 'center',
    }).setOrigin(0.5).setDepth(HUD_DEPTH.overlay).setAlpha(0);
    this.tweens.add({ targets: banner, alpha: 1, duration: 300, yoyo: true, hold: 1600, onComplete: () => banner.destroy() });
    this.time.delayedCall(2300, () => w.advance());
  }

  /** Re-show results without the doors (after a repair). */
  private showResultsPanelOnly(): void {
    this.doors?.destroy();
    this.doors = null;
    this.showResults();
  }

  private advanceFromResults(): void {
    this.hideOverlay();
    this.doors?.destroy();
    this.doors = null;
    this.session.world.advance();
  }

  private showFailed(): void {
    if (this.overlay) this.hideOverlay();
    this.overlayKind = 'failed';
    music.play(null);
    sfx.defeatSting();
    this.closeWithDoors(() => {
      const { world, profile } = this.session;
      const wrecked = this.wreckedShips();
      const cost = wrecked.reduce((t, w) => t + w.cost, 0);
      const endless = world.endless;
      const head = endless ? `RUN OVER: ${world.level.number - 1} LEVELS` : 'MISSION FAILED';
      const items: Phaser.GameObjects.GameObject[] = [
        this.add.text(0, -300, head, { fontFamily: FONT, fontSize: '72px', color: '#ff5466' }).setOrigin(0.5),
        this.add.text(0, -190, this.statLines(), { fontFamily: FONT, fontSize: '26px', color: COLORS.uiText, align: 'center', lineSpacing: 8 }).setOrigin(0.5, 0),
        new MetalButton(this, -480, 290, 'EXIT TO MENU', () => this.session.leave('menu'), { width: 300, fontSize: 22, accent: 0x44556a }),
        new MetalButton(this, -160, 290, 'FLEET', () => this.session.leave('fleet'), { width: 300, fontSize: 24 }),
        new MetalButton(this, 160, 290, wrecked.length ? `REPAIR ${cost} EXP` : 'FLEET READY', () => {
          if (!wrecked.length) return;
          if (this.quickRepair() === 0) this.comm.say('NOT ENOUGH EXP FOR REPAIRS', true);
          else {
            sfx.purchase();
            this.comm.say('REPAIRS DONE. READY TO RETRY.', false);
          }
        }, { width: 300, fontSize: 20, accent: 0x3dffc5 }),
        new MetalButton(this, 480, 290, 'RETRY', () => {
          const lead = findShip(profile, profile.lineup.lead);
          if (!lead || lead.wrecked) this.session.leave('fleet');
          else this.session.restart();
        }, { width: 300, accent: 0xff7a3c }),
      ];
      this.showOverlay('failed', items, false);
    });
  }

  // ---------------------------------------------------------------- overlay plumbing

  private closeWithDoors(then: () => void): void {
    this.doors?.destroy();
    this.doors = new Doors(this, HUD_DEPTH.overlay - 1);
    this.doors.close(420, then);
  }

  private showOverlay(kind: OverlayKind, items: Phaser.GameObjects.GameObject[], dim = true): void {
    const { width, height } = this.scale;
    const children: Phaser.GameObjects.GameObject[] = [];
    if (dim) children.push(this.add.rectangle(0, 0, width * 2, height * 2, 0x02040a, 0.72).setInteractive());
    else {
      // Behind the doors: a console panel so text never sits on the door seam.
      children.push(this.add.rectangle(0, 0, width * 2, height * 2, 0x000000, 0.001).setInteractive());
      const panel = this.add.graphics();
      panel.fillStyle(0x060b14, 0.94).fillRoundedRect(-640, -400, 1280, 790, 18);
      panel.lineStyle(3, kind === 'failed' ? 0xff5466 : 0x3dffc5, 0.8).strokeRoundedRect(-640, -400, 1280, 790, 18);
      panel.lineStyle(1, 0xffffff, 0.05);
      for (let y = -392; y < 390; y += 5) panel.lineBetween(-632, y, 632, y);
      children.push(panel);
    }
    this.overlay = this.add.container(width / 2, height / 2, [...children, ...items]).setDepth(HUD_DEPTH.overlay).setAlpha(0);
    this.overlayKind = kind;
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 220 });
  }

  private hideOverlay(): void {
    this.overlay?.destroy();
    this.overlay = null;
    if (this.overlayKind !== 'failed') this.overlayKind = null;
  }
}
