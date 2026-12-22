/**
 * HudScene: screen-space layer over the battle.
 *
 * Owns the touch controls (joystick, FIRE), hull and wave readouts, the comm
 * panel, edge pointers, the SIGNAL LOST countdown, and the pause and
 * game-over overlays. Reads the world through the BattleSession; changes it only
 * through session methods (pause, restart).
 */
import Phaser from 'phaser';
import { COLORS, FONT, HUD_DEPTH } from '../config/display';
import { SHIP_ORDER, SHIPS } from '../config/ships';
import { FireButton } from '../input/FireButton';
import { VirtualJoystick } from '../input/VirtualJoystick';
import { CommPanel } from '../ui/CommPanel';
import { EdgePointers } from '../ui/EdgePointers';
import { MetalButton } from '../ui/MetalButton';
import type { BattleSession } from './BattleSession';

export class HudScene extends Phaser.Scene {
  private session!: BattleSession;
  private joystick!: VirtualJoystick;
  private fire!: FireButton;
  private comm!: CommPanel;
  private pointers!: EdgePointers;
  private hull!: Phaser.GameObjects.Graphics;
  private shipLabel!: Phaser.GameObjects.Text;
  private waveLabel!: Phaser.GameObjects.Text;
  private signalText!: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Text;
  private overlay: Phaser.GameObjects.Container | null = null;
  private ended = false;

  constructor() {
    super('hud');
  }

  create(session: BattleSession): void {
    this.session = session;
    this.ended = false;
    this.overlay = null;
    this.input.addPointer(3);

    this.pointers = new EdgePointers(this, HUD_DEPTH.pointers);
    this.joystick = new VirtualJoystick(this, HUD_DEPTH.controls);
    this.fire = new FireButton(this, HUD_DEPTH.controls);
    session.input.add(this.joystick);
    session.input.add(this.fire);

    this.hull = this.add.graphics().setDepth(HUD_DEPTH.panels);
    this.shipLabel = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '24px', color: COLORS.uiText }).setDepth(HUD_DEPTH.panels);
    this.waveLabel = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '26px', color: COLORS.uiText }).setOrigin(1, 0).setDepth(HUD_DEPTH.panels);
    this.signalText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '64px', color: COLORS.warn, align: 'center' })
      .setOrigin(0.5).setDepth(HUD_DEPTH.overlay).setVisible(false);
    this.pauseBtn = this.add.text(0, 0, 'II', { fontFamily: FONT, fontSize: '44px', color: COLORS.uiText })
      .setOrigin(0.5).setDepth(HUD_DEPTH.controls).setPadding(24).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerup', () => this.openPause());

    this.comm = new CommPanel(this, HUD_DEPTH.panels);
    const bus = session.world.bus;
    const offs = [
      bus.on('comm', (m) => this.comm.say(m.text, m.priority === 'alert')),
      bus.on('shipDestroyed', () => this.time.delayedCall(900, () => this.showEnd('SHIP DESTROYED'))),
      bus.on('shipLost', () => this.time.delayedCall(600, () => this.showEnd('SIGNAL LOST'))),
    ];
    this.events.once('shutdown', () => offs.forEach((off) => off()));

    this.input.keyboard?.on('keydown-ESC', () => (this.session.paused ? this.closePause() : this.openPause()));

    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
    this.layout();
    this.comm.say(`${SHIPS[session.world.player.def.id].name.toUpperCase()} ONLINE. HOSTILES INBOUND.`, false);
  }

  /** Called by the platform layer when the app is backgrounded. */
  pauseFromSystem(): void {
    if (!this.ended && !this.session.paused) this.openPause();
  }

  /** Android back button. Returns 'exit' only when there's nothing left to close. */
  handleBack(): 'exit' | 'handled' {
    if (this.ended) return 'exit';
    if (this.session.paused) this.closePause();
    else this.openPause();
    return 'handled';
  }

  override update(_t: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.comm.update(dt);
    const { world, camera } = this.session;
    const { width, height } = this.scale;

    this.pointers.draw(world, camera.worldView, width, height);
    this.drawHull(world.player.hull / world.player.maxHull);
    this.waveLabel.setText(`WAVE ${world.wave.number}   KILLS ${world.kills}`);

    const s = world.signal.secondsLeft;
    this.signalText.setVisible(s !== null && world.outcome === 'running');
    if (s !== null) this.signalText.setText(`SIGNAL LOST IN ${Math.ceil(s)}\nRETURN TO COMMS RANGE`);
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.joystick.layout(width, height);
    this.fire.layout(width, height);
    this.comm.layout(width);
    this.shipLabel.setPosition(40, 30);
    this.waveLabel.setPosition(width - 120, 34);
    this.pauseBtn.setPosition(width - 60, 52);
    this.signalText.setPosition(width / 2, height * 0.38);
    this.overlay?.setPosition(width / 2, height / 2);
  }

  private drawHull(frac: number): void {
    const g = this.hull;
    const w = 380;
    const k = Phaser.Math.Clamp(frac, 0, 1);
    g.clear();
    g.fillStyle(0x000000, 0.5).fillRoundedRect(40, 68, w, 22, 6);
    g.fillStyle(k > 0.3 ? COLORS.hullGood : COLORS.hullLow, 0.95).fillRoundedRect(42, 70, (w - 4) * k, 18, 5);
    g.lineStyle(2, 0xbfeaff, 0.6).strokeRoundedRect(40, 68, w, 22, 6);
    const p = this.session.world.player.def;
    this.shipLabel.setText(`${p.name.toUpperCase()}  ·  ${p.role.toUpperCase()}`);
  }

  private openPause(): void {
    if (this.overlay || this.ended) return;
    this.session.setPaused(true);
    const profile = this.session.profile;
    const current = this.session.world.player.def.id;
    const nextShip = SHIP_ORDER[(SHIP_ORDER.indexOf(current) + 1) % SHIP_ORDER.length]!;

    const items: Phaser.GameObjects.GameObject[] = [
      this.add.text(0, -250, 'PAUSED', { fontFamily: FONT, fontSize: '72px', color: COLORS.uiText }).setOrigin(0.5),
      new MetalButton(this, 0, -110, 'RESUME', () => this.closePause()),
      new MetalButton(this, 0, 0, `TRY ${SHIPS[nextShip].name.toUpperCase()}`, () => this.session.restart(nextShip)),
      new MetalButton(this, 0, 110, `SCREEN SHAKE: ${profile.settings.screenShake ? 'ON' : 'OFF'}`, () => {
        profile.settings.screenShake = !profile.settings.screenShake;
        this.session.store.save(profile);
        this.session.restart();
      }, { width: 460 }),
      this.add.text(0, 220, 'Ship switching and the restart on toggle are sandbox tools for this build.', {
        fontFamily: FONT, fontSize: '18px', color: COLORS.uiDim,
      }).setOrigin(0.5),
    ];
    this.showOverlay(items);
  }

  private closePause(): void {
    this.hideOverlay();
    this.session.setPaused(false);
  }

  private showEnd(title: string): void {
    if (this.ended) return;
    this.ended = true;
    this.hideOverlay();
    const w = this.session.world;
    const items: Phaser.GameObjects.GameObject[] = [
      this.add.text(0, -200, title, { fontFamily: FONT, fontSize: '80px', color: '#ff5466' }).setOrigin(0.5),
      this.add.text(0, -90, `WAVE ${w.wave.number}   ·   ${w.kills} KILLS   ·   BEST WAVE ${this.session.profile.bestWave}`, {
        fontFamily: FONT, fontSize: '30px', color: COLORS.uiText,
      }).setOrigin(0.5),
      new MetalButton(this, 0, 60, 'RELAUNCH', () => this.session.restart(), { accent: 0xff7a3c }),
    ];
    this.showOverlay(items);
  }

  private showOverlay(items: Phaser.GameObjects.GameObject[]): void {
    const { width, height } = this.scale;
    const dim = this.add.rectangle(0, 0, width * 2, height * 2, 0x02040a, 0.72).setInteractive();
    this.overlay = this.add.container(width / 2, height / 2, [dim, ...items]).setDepth(HUD_DEPTH.overlay).setAlpha(0);
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 260 });
  }

  private hideOverlay(): void {
    this.overlay?.destroy();
    this.overlay = null;
  }
}
