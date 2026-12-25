/**
 * MissionHudScene: the screen layer over a story mission. Controls appear only
 * when the mission hands them over, a pixel arrow shows what to do with them,
 * and the comms panel carries the dialogue. Ends behind the blast doors.
 */
import Phaser from 'phaser';
import { music } from '../audio/Music';
import { samples } from '../audio/Samples';
import * as sfx from '../audio/sounds';
import { COLORS, FONT, HUD_DEPTH } from '../config/display';
import { FireButton } from '../input/FireButton';
import { VirtualJoystick } from '../input/VirtualJoystick';
import { callsign, cleanName, defaultCallsign } from '../platform/pilot';
import { drawHullBar } from '../ui/BattleWidgets';
import { Doors } from '../ui/Doors';
import { EdgePointers } from '../ui/EdgePointers';
import { MetalButton } from '../ui/MetalButton';
import { RenameOverlay } from '../ui/RenameOverlay';
import { StoryComm } from '../ui/StoryComm';
import { StoryHint } from '../ui/StoryHint';
import { MISSION_TITLE } from '../story/OpeningMission';
import type { MissionSession } from './MissionScene';

const DOOR_DEPTH = 200;

export class MissionHudScene extends Phaser.Scene {
  private session!: MissionSession;
  private joystick!: VirtualJoystick;
  private fire!: FireButton;
  private comm!: StoryComm;
  private hint!: StoryHint;
  private pointers!: EdgePointers;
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
    this.over = false;
    this.input.enabled = true;
    this.input.addPointer(3);
    const { world, input } = session;

    this.pointers = new EdgePointers(this, HUD_DEPTH.pointers);
    this.hull = this.add.graphics().setDepth(HUD_DEPTH.panels);
    this.joystick = new VirtualJoystick(this, HUD_DEPTH.controls);
    this.fire = new FireButton(this, HUD_DEPTH.controls, () => ({
      charge: world.player.charge, cooldown: Math.max(0, world.player.heavyCooldown), offline: 0, name: world.player.def.heavy.name,
    }));
    this.joystick.setEnabled(false);
    this.fire.setEnabled(false);
    input.add(this.joystick);
    input.add(this.fire);
    this.comm = new StoryComm(this, session.mission.dialogue, () => callsign(session.profile.pilot), HUD_DEPTH.panels, session.profile.story.look);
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

    // The cutscene ends in a white flash; it clears here.
    const { width, height } = this.scale;
    const flash = this.add.rectangle(0, 0, width, height, 0xfffbe0).setOrigin(0).setDepth(DOOR_DEPTH);
    this.tweens.add({ targets: flash, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
  }

  override update(time: number, deltaMs: number): void {
    const { world, mission, camera, paused } = this.session;
    const { width, height } = this.scale;
    this.joystick.setEnabled(mission.controls.stick);
    this.fire.setEnabled(mission.controls.fire);
    this.fire.update(time / 1000);
    this.pointers.draw(world, camera.worldView, width, height);
    drawHullBar(this.hull, mission.controls.stick ? world.player.hull / world.player.maxHull : null);
    if (paused) return;
    this.comm.setVisible(!this.naming);
    this.comm.update(deltaMs / 1000);
    this.hint.update(deltaMs / 1000, this.over ? null : mission.hint, {
      stick: this.joystick.rest, fire: { x: this.fire.x, y: this.fire.y }, charged: world.player.charge >= 1,
    });
    if (mission.naming && !this.naming) this.askName();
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
    this.pauseBtn.setPosition(width - 60, 52);
    this.pauseMenu?.setPosition(width / 2, height / 2);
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
    }, { title: 'IDENTIFY YOURSELF, CADET', cancel: 'SKIP', dim: 0.3 });
  }

  // ---------------------------------------------------------------- pause

  private pause(): void {
    if (this.pauseMenu || this.over || this.naming) return;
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
    new Doors(this, DOOR_DEPTH).close(360, () => this.session.leave());
  }

  // ---------------------------------------------------------------- the end

  /** The doors shut on the battle and open on what comes next. */
  private finish(): void {
    if (this.over) return;
    this.over = true;
    this.input.enabled = false;
    const { profile, store } = this.session;
    profile.story.completed = Math.max(profile.story.completed, 1);
    store.save(profile);
    music.play(null);
    sfx.levelCleared();
    const doors = new Doors(this, DOOR_DEPTH);
    doors.close(420, () => {
      this.session.paused = true;
      this.showCard();
      music.play('home');
      doors.open(900, 500, () => (this.input.enabled = true));
    });
  }

  private showCard(): void {
    const { width, height } = this.scale;
    const line = (y: number, s: string, size: number, color: string): Phaser.GameObjects.Text =>
      this.add.text(0, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5);
    const name = line(-70, MISSION_TITLE, 92, '#f1fbff');
    name.setShadow(0, 0, '#38e8ff', 22, true, true);
    this.add.container(width / 2, height / 2, [
      this.add.rectangle(0, 0, width * 2, height * 2, 0x03050b).setInteractive(),
      line(-190, 'CHAPTER ONE  ·  MISSION ONE', 26, COLORS.uiDim),
      name,
      line(30, `${callsign(this.session.profile.pilot)} MADE IT HOME.`, 30, COLORS.comm),
      line(110, 'NEXT: SECOND CHANCE. COMING SOON.', 24, COLORS.warn),
      new MetalButton(this, 0, 250, 'CONTINUE', () => {
        this.input.enabled = false;
        new Doors(this, DOOR_DEPTH).close(360, () => this.session.leave());
      }, { width: 420, accent: 0xffc21a }),
    ]).setDepth(HUD_DEPTH.overlay);
  }
}
