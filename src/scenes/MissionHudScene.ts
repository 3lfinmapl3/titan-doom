/**
 * MissionHudScene: the screen layer over a story mission. Controls appear only
 * when the mission hands them over, a hint shows what to do with them,
 * the GPS points home, the call panel carries the dialogue and the comms panel
 * the ship's own messages.
 */
import Phaser from 'phaser';
import { samples } from '../audio/Samples';
import { COLORS, FONT, HUD_DEPTH } from '../config/display';
import { FireButton } from '../input/FireButton';
import { VirtualJoystick } from '../input/VirtualJoystick';
import { callsign, cleanName, defaultCallsign } from '../platform/pilot';
import { drawHullBar } from '../ui/BattleWidgets';
import { Doors } from '../ui/Doors';
import { EdgePointers } from '../ui/EdgePointers';
import { GpsPointer } from '../ui/GpsPointer';
import { MetalButton } from '../ui/MetalButton';
import { RenameOverlay } from '../ui/RenameOverlay';
import { CommPanel } from '../ui/CommPanel';
import { BillTicker } from '../ui/BillTicker';
import { showDebrief, showDefeat } from '../ui/debrief';
import { PlaceMark } from '../ui/PlaceMark';
import { StoryComm } from '../ui/StoryComm';
import { StoryHint } from '../ui/StoryHint';
import { WingOrders } from '../ui/WingOrders';
import { finishMission } from '../meta/story';
import { COMPUTER_VOICE } from '../story/cast';
import type { RadioNote } from '../story/StoryMission';
import type { MissionSession } from './MissionScene';

const COVER_DEPTH = 200;
/** How slowly the last picture fades, while the ships fly on in it. */
const DARK_MS = 4200;

export class MissionHudScene extends Phaser.Scene {
  private session!: MissionSession;
  private joystick!: VirtualJoystick;
  private fire!: FireButton;
  private comm!: StoryComm;
  /** The painted console: messages from the ship itself. */
  private radio!: CommPanel;
  private note: RadioNote | null = null;
  /** What the act paid; null on a replay. */
  private paid: { exp: number } | null = null;
  private hint!: StoryHint;
  private pointers!: EdgePointers;
  private gps!: GpsPointer;
  private mark!: PlaceMark;
  private orders!: WingOrders;
  private ticker: BillTicker | null = null;
  private hull!: Phaser.GameObjects.Graphics;
  private pauseBtn!: Phaser.GameObjects.Text;
  private pauseMenu: Phaser.GameObjects.Container | null = null;
  private naming = false;
  private over = false;

  constructor() {
    super('missionHud');
  }

  create(session: MissionSession): void {
    this.session = session;
    this.pauseMenu = null;
    this.naming = false;
    this.note = null;
    this.over = false;
    this.paid = null;
    this.input.enabled = true;
    this.input.addPointer(3);
    const { world, input } = session;

    this.pointers = new EdgePointers(this, HUD_DEPTH.pointers);
    this.gps = new GpsPointer(this, HUD_DEPTH.pointers);
    this.mark = new PlaceMark(this, HUD_DEPTH.pointers);
    this.orders = new WingOrders(this, HUD_DEPTH.controls, (o) => session.mission.command(o));
    this.ticker = session.mission.bill && new BillTicker(this, session.mission.bill, HUD_DEPTH.panels);
    this.hull = this.add.graphics().setDepth(HUD_DEPTH.panels);
    this.joystick = new VirtualJoystick(this, HUD_DEPTH.controls);
    this.fire = new FireButton(this, HUD_DEPTH.controls, () => ({
      charge: world.player.charge, cooldown: Math.max(0, world.player.heavyCooldown), offline: 0, name: world.player.def.heavy.name,
    }));
    this.joystick.setEnabled(false);
    this.fire.setEnabled(false);
    input.add(this.joystick);
    input.add(this.fire);
    this.comm = new StoryComm(this, session.mission.dialogue, () => callsign(session.profile.pilot), HUD_DEPTH.panels);
    this.radio = new CommPanel(this, HUD_DEPTH.panels, COMPUTER_VOICE);
    this.hint = new StoryHint(this, HUD_DEPTH.controls + 5);

    this.pauseBtn = this.add.text(0, 0, 'II', { fontFamily: FONT, fontSize: '44px', color: COLORS.uiText })
      .setOrigin(0.5).setDepth(HUD_DEPTH.controls).setPadding(24).setInteractive({ useHandCursor: true });
    this.pauseBtn.on('pointerup', () => this.pause());
    this.input.keyboard?.on('keydown-ESC', () => (this.pauseMenu ? this.resume() : this.pause()));

    this.scale.on('resize', this.layout, this);
    const off = world.bus.on('levelComplete', () => this.finish());
    this.events.once('shutdown', () => {
      off();
      this.scale.off('resize', this.layout, this);
    });
    this.layout();

    if (session.entry === 'seamless') {
      // The controls come up gently over the picture the opening left.
      this.cameras.main.setAlpha(0);
      this.tweens.add({ targets: this.cameras.main, alpha: 1, duration: 1400, delay: 700 });
      return;
    }
    this.cameras.main.setAlpha(1);
    // Out of the dark, unless the opening runs straight into the mission.
    const { width, height } = this.scale;
    const cover = this.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setDepth(COVER_DEPTH);
    this.tweens.add({ targets: cover, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => cover.destroy() });
  }

  override update(time: number, deltaMs: number): void {
    const { world, mission, camera, paused } = this.session;
    const { width, height } = this.scale;
    this.joystick.setEnabled(mission.controls.stick);
    this.fire.setEnabled(mission.controls.fire);
    this.fire.update(time / 1000);
    this.pauseBtn.setVisible(mission.seat === null);
    if (mission.seat === null) this.pointers.draw(world, camera.worldView, width, height);
    else this.pointers.clear();
    drawHullBar(this.hull, mission.naming || mission.landing !== null || mission.seat !== null ? null : world.player.hull / world.player.maxHull);
    if (paused) return;
    const { home } = mission;
    this.gps.update(deltaMs / 1000, mission.gps && !this.over, home.bearing, home.distance, home.km, width, height);
    this.mark.update(deltaMs / 1000, this.over ? null : mission.mark, camera, width, height);
    this.orders.update(deltaMs / 1000, this.over ? null : mission.orders, this.fire);
    this.ticker?.update();
    this.comm.setVisible(!this.naming && !this.over);
    this.comm.setHeld(mission.calling);
    this.comm.setGlitch(mission.glitch);
    this.comm.update(deltaMs / 1000);
    this.showNote(this.over ? null : mission.radio);
    this.radio.update(deltaMs / 1000);
    this.hint.update(deltaMs / 1000, this.over ? null : mission.hint, {
      stick: this.joystick.rest, fire: { x: this.fire.x, y: this.fire.y }, charged: world.player.charge >= 1,
    });
    if (mission.naming && !this.naming) this.askName();
    if (mission.failed) this.lost();
  }

  handleBack(): 'exit' | 'handled' {
    if (this.pauseMenu) this.resume();
    else this.pause();
    return 'handled';
  }

  /** Called by the platform layer when the app is backgrounded. */
  pauseFromSystem(): void {
    this.pause();
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.joystick.layout(width, height);
    this.fire.layout(width, height);
    this.comm.layout(width, height);
    this.radio.layout(width);
    this.pauseBtn.setPosition(width - 60, 52);
    this.pauseMenu?.setPosition(width / 2, height / 2);
  }

  private showNote(note: RadioNote | null): void {
    if (note === this.note) return;
    this.note = note;
    this.radio.hold(note?.waiting ? note.text : null);
    if (!note) this.radio.dismiss();
    else if (!note.waiting) this.radio.say(note.text, note.alert);
  }

  /** The ship flies on behind the keyboard while the pilot says who they are. */
  private askName(): void {
    this.naming = true;
    const { profile, store, mission } = this.session;
    new RenameOverlay(this, '', (typed) => {
      profile.pilot.name = cleanName(typed ?? '') ?? defaultCallsign(profile.pilot);
      store.save(profile);
      this.naming = false;
      mission.setName(profile.pilot.name);
    }, { title: 'CONFIRM YOUR IDENTITY, FALCON', cancel: 'SKIP', dim: 0.3 });
  }

  // ---------------------------------------------------------------- pause

  private pause(): void {
    if (this.pauseMenu || this.over || this.naming || this.session.mission.seat !== null) return;
    this.session.paused = true;
    const { width, height } = this.scale;
    this.pauseMenu = this.add.container(width / 2, height / 2, [
      this.add.rectangle(0, 0, width * 2, height * 2, 0x02040a, 0.72).setInteractive(),
      this.add.text(0, -190, 'PAUSED', { fontFamily: FONT, fontSize: '64px', color: COLORS.uiText }).setOrigin(0.5),
      new MetalButton(this, 0, -50, 'RESUME', () => this.resume(), { width: 440, accent: 0xffc21a }),
      new MetalButton(this, 0, 55, 'EXIT TO MENU', () => this.exit(), { width: 440, fontSize: 26, accent: 0x44556a }),
      this.add.text(0, 150, 'The mission starts over next time.', { fontFamily: FONT, fontSize: '20px', color: COLORS.uiDim }).setOrigin(0.5),
    ]).setDepth(HUD_DEPTH.overlay);
  }

  private resume(): void {
    this.pauseMenu?.destroy();
    this.pauseMenu = null;
    this.session.paused = false;
  }

  private exit(): void {
    if (this.over) return;
    this.over = true;
    this.input.enabled = false;
    samples.fadeStage();
    new Doors(this, COVER_DEPTH).close(360, () => this.session.leave());
  }

  // ---------------------------------------------------------------- the end

  /** She is down. The screen goes dark over the pad, and the debrief comes up. */
  private finish(): void {
    if (this.over) return;
    this.over = true;
    this.input.enabled = false;
    const { profile, store } = this.session;
    this.paid = finishMission(profile, this.session.index);
    store.save(profile);
    samples.fadeStage();
    const { epilogue } = this.session;
    const { width, height } = this.scale;
    const dark = this.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x000000).setDepth(COVER_DEPTH).setAlpha(0);
    this.tweens.add({
      targets: dark, alpha: 1, duration: DARK_MS, ease: 'Sine.easeIn',
      onComplete: () => {
        this.session.paused = true;
        this.time.delayedCall(900, () => (epilogue ? epilogue(this.paid) : this.showEnd()));
      },
    });
  }

  /** Called off: the hangar doors close over it, and open on the figures. */
  private lost(): void {
    if (this.over) return;
    this.over = true;
    this.input.enabled = false;
    const doors = new Doors(this, COVER_DEPTH + 10);
    doors.close(420, () => {
      const { session } = this;
      session.paused = true;
      const leaveBy = (then: () => void) => (): void => {
        this.input.enabled = false;
        samples.fadeStage();
        new Doors(this, COVER_DEPTH + 10).close(360, then);
      };
      const boot = showDefeat(this, COVER_DEPTH, { world: session.world, profile: session.profile, index: session.index, part: session.mission.part, onRetry: leaveBy(session.retry), onLeave: leaveBy(session.leave) });
      doors.open(640, 220, () => {
        this.input.enabled = true;
        boot();
      });
    });
  }

  private showEnd(): void {
    this.input.enabled = true;
    const { world, profile, index, leave } = this.session;
    showDebrief(this, COVER_DEPTH + 1, { world, profile, index, paid: this.paid, onDone: leave });
  }
}
