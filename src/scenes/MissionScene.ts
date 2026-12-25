/**
 * MissionScene: flies a story mission. It hosts the same battle simulation and
 * renderers as BattleScene, but a mission script (src/story) decides what
 * happens, and MissionHudScene shows only what the script has handed over.
 *
 * Nothing in here touches the fleet, rank or currencies: a mission only
 * records that it was completed.
 */
import Phaser from 'phaser';
import { BattleAudio } from '../audio/BattleAudio';
import { music } from '../audio/Music';
import { InputHub } from '../input/InputHub';
import { KeyboardControls } from '../input/KeyboardControls';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Backdrop } from '../render/Backdrop';
import { BaseRenderer } from '../render/BaseRenderer';
import { CameraDirector } from '../render/CameraDirector';
import { DebrisRenderer } from '../render/DebrisRenderer';
import { EffectsRenderer } from '../render/EffectsRenderer';
import { SpaceDust } from '../render/SpaceDust';
import { WorldRenderer } from '../render/WorldRenderer';
import { newSkillRecord } from '../sim/director/SkillRecord';
import { World } from '../sim/World';
import { OpeningMission, type Score, type Shot } from '../story/OpeningMission';
import type { MenuData } from '../ui/screen';
import { FixedStep, unzoomedView } from './FixedStep';

/** Keeps the ship clear of the big comms panel. */
const CALL_LIFT = -170;
/**
 * How close the camera sits, and how far it leans the way the ship flies (1 =
 * as in the campaign). Closer than the campaign, so the ship reads well on a
 * small phone. In flight it leans ahead to show what's coming; in a fight
 * hardly at all, because the enemy is on the ship's tail.
 */
const CAMERA: Readonly<Record<Shot, { view: number; lean: number }>> = {
  flight: { view: 1.32, lean: 1.7 }, fight: { view: 1.15, lean: 0.4 }, arrival: { view: 0.85, lean: 1 },
};

/** Shared with MissionHudScene. */
export interface MissionSession {
  world: World;
  mission: OpeningMission;
  input: InputHub;
  camera: Phaser.Cameras.Scene2D.Camera;
  profile: Profile;
  store: SaveStore<Profile>;
  paused: boolean;
  /** Switches to the menu; the HUD has already covered the screen. */
  leave(): void;
}

export class MissionScene extends Phaser.Scene {
  private session!: MissionSession;
  private clock!: FixedStep;
  private worldRenderer!: WorldRenderer;
  private debris!: DebrisRenderer;
  private base!: BaseRenderer;
  private effects!: EffectsRenderer;
  private backdrop!: Backdrop;
  private dust!: SpaceDust;
  private feel!: CameraDirector;
  private sound_!: BattleAudio;
  private score: Score | null = null;

  constructor() {
    super('mission');
  }

  create({ store, profile }: MenuData): void {
    this.clock = new FixedStep();
    this.score = null;
    const world = new World({
      leadShip: 'falcon', squad: [], level: 1, mode: 'adaptive', emergencyCalls: false,
      // A throwaway record: the story never counts towards rank.
      skill: newSkillRecord(), tech: 0, now: Date.now(), scripted: true,
    });
    const mission = new OpeningMission(world, profile.pilot.name);
    const input = new InputHub();
    input.add(new KeyboardControls(this));

    this.backdrop = new Backdrop(this, 0);
    this.dust = new SpaceDust(this);
    this.worldRenderer = new WorldRenderer(this, world);
    this.debris = new DebrisRenderer(this, mission.field, world);
    this.base = new BaseRenderer(this, mission.home);
    this.effects = new EffectsRenderer(this, world, profile.settings);
    const cam = this.cameras.main;
    cam.setBackgroundColor('#05060f');
    this.feel = new CameraDirector(cam, world, profile.settings);
    this.sound_ = new BattleAudio(world, () => cam.worldView, false);

    this.session = {
      world, mission, input, camera: cam, profile, store, paused: false,
      leave: () => {
        this.scene.stop('missionHud');
        this.scene.start('menu', { store, profile });
      },
    };
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      mission.destroy();
      this.feel.destroy();
      this.sound_.destroy();
    });
    this.scene.launch('missionHud', this.session);
  }

  override update(_time: number, deltaMs: number): void {
    const { world, mission, input, paused } = this.session;
    const realDt = Math.min(0.1, deltaMs / 1000);
    const cam = this.cameras.main;
    if (!paused) {
      mission.update(realDt);
      this.feel.slowTo = mission.slowTo;
      this.feel.view = CAMERA[mission.shot].view;
      this.feel.reach = CAMERA[mission.shot].lean;
      this.feel.lift = mission.calling ? CALL_LIFT : 0;
      this.clock.run(realDt, this.feel.timeScale, (dt) => {
        world.step({ dt, intent: mission.steer(input.read()), view: unzoomedView(cam) });
        mission.step(dt);
      });
      this.playScore(mission.score);
    }
    this.feel.update(realDt, paused);
    this.worldRenderer.render();
    this.debris.render(paused ? 0 : realDt * this.feel.timeScale);
    this.base.update(paused ? 0 : realDt);
    this.effects.update(realDt);
    this.backdrop.update(cam);
    this.dust.update(cam, realDt);
    this.sound_.update(realDt, paused);
  }

  private playScore(score: Score | null): void {
    if (score === this.score) return;
    this.score = score;
    music.play(score);
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.backdrop.resize(size.width, size.height);
  }
}
