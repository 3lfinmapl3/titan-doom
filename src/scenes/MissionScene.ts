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
import { Ambience } from '../audio/Ambience';
import { music } from '../audio/Music';
import { InputHub } from '../input/InputHub';
import { KeyboardControls } from '../input/KeyboardControls';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Backdrop } from '../render/Backdrop';
import { CameraDirector } from '../render/CameraDirector';
import { HazardRenderer } from '../render/HazardRenderer';
import { EffectsRenderer } from '../render/EffectsRenderer';
import { SpaceDust } from '../render/SpaceDust';
import { StageProps } from '../render/StageProps';
import { StoryProps } from '../render/StoryProps';
import { WreckRenderer } from '../render/WreckRenderer';
import { WorldRenderer } from '../render/WorldRenderer';
import { TitanBelow } from '../render/film/TitanBelow';
import { newSkillRecord } from '../sim/director/SkillRecord';
import { World } from '../sim/World';
import { OpeningMission } from '../story/OpeningMission';
import type { Score, Shot, StoryMission, StoryMoment } from '../story/StoryMission';
import { defeats } from '../story/defeats';
import { ThreeBlinks } from '../story/ThreeBlinks';
import { Violet } from '../story/Violet';
import type { Again } from '../story/WaveMission';
import * as sfx from '../audio/sounds';
import { HANDOVER } from '../story/film/EscapeFilm';
import { LAUNCH_HANDOVER } from '../story/film/LaunchFilm';
import type { MenuData } from '../ui/screen';
import type { LandingData } from './LandingScene';
import type { SeatData } from './SeatScene';
import { FixedStep, unzoomedView } from './FixedStep';

/** Which battle backdrop each mission flies in front of. */
const BACKDROPS = [0, 3, 1] as const;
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
  close: { view: 1.45, lean: 0.8 }, wide: { view: 0.6, lean: 0.4 },
};

/** What a moment of the story sounds like. */
const MOMENTS: Partial<Record<StoryMoment, () => void>> = {
  billed: sfx.billed, dodge: sfx.dodge, lost: sfx.defeatSting, runway: sfx.engineCatches, takeoff: () => sfx.launchPass(1), box: sfx.boxBeep, stall: sfx.engineFails,
  restart: () => {
    sfx.boot();
    sfx.engineCatches();
  },
  hook: () => {
    sfx.buckle();
    sfx.cableTaut(0.8);
  },
  taut: () => sfx.cableTaut(0.4), smash: sfx.crunch,
  huge: () => {
    sfx.groan(1);
    sfx.debrisPast(1);
  },
  hurl: () => {
    sfx.debrisPast(0.9);
    sfx.boot();
  },
  spit: () => {
    sfx.explosion(260);
    sfx.debrisPast(1);
  },
  greet: sfx.flyby,
};

/** How the picture opens: on from the film before it, or out of the dark. */
export type Entry = 'seamless' | 'dark';
/** `index`: which mission (story/missions.ts). */
/** `again`: another try after a defeat, from where it can be lost. */
export type MissionData = MenuData & { index?: number; entry?: Entry; again?: Again };

/** Shared with MissionHudScene. */
export interface MissionSession {
  index: number;
  entry: Entry;
  world: World;
  mission: StoryMission;
  input: InputHub;
  camera: Phaser.Cameras.Scene2D.Camera;
  profile: Profile;
  store: SaveStore<Profile>;
  paused: boolean;
  /** Switches to the menu; the HUD has already covered the screen. */
  leave(): void;
  /** The mission has a last scene in the hangar: goes there. `paid`: what it earned. */
  epilogue: ((paid: { exp: number } | null) => void) | null;
  /** The mission was lost: flies the part that matters again. */
  retry: () => void;
}

export class MissionScene extends Phaser.Scene {
  private session!: MissionSession;
  private clock!: FixedStep;
  private worldRenderer!: WorldRenderer;
  private hazards!: HazardRenderer;
  /** Only where the first mission begins. */
  private titan: TitanBelow | null = null;
  private effects!: EffectsRenderer;
  private wrecks!: WreckRenderer;
  private props!: StoryProps;
  private stage: StageProps | null = null;
  /** Rings in a row. */
  private chimes = 0;
  private backdrop!: Backdrop;
  private dust!: SpaceDust;
  private feel!: CameraDirector;
  private sound_!: BattleAudio;
  private ambience!: Ambience;
  /** What is playing; undefined before the first look. */
  private score: Score | null | undefined;

  constructor() {
    super('mission');
  }

  create({ store, profile, index = 0, entry = 'dark', again }: MissionData): void {
    this.clock = new FixedStep();
    this.score = undefined;
    const world = new World({
      leadShip: 'falcon', squad: index === 2 ? ['hammer'] : [], level: 1, mode: 'adaptive', emergencyCalls: false,
      // A throwaway record: the story never counts towards rank.
      skill: newSkillRecord(), tech: 0, now: Date.now(), scripted: true,
    });
    const three = index === 1 ? new ThreeBlinks(world, profile.pilot.name, again) : null;
    const violet = index === 2 ? new Violet(world, profile.pilot.name, again) : null;
    const mission = three ?? violet ?? new OpeningMission(world, profile.pilot.name);
    this.chimes = 0;
    mission.onMoment = (m) => {
      if (m === 'gate') {
        sfx.ring(this.chimes++);
        return;
      }
      this.chimes = 0;
      MOMENTS[m]?.();
      if (m === 'huge' || m === 'takeoff' || m === 'spit') this.cameras.main.shake(m === 'huge' ? 1600 : 700, 0.006);
      if (m === 'won') defeats.clear(index);
      if (m === 'lost') defeats.add(index);
    };
    const input = new InputHub();
    input.add(new KeyboardControls(this));

    this.backdrop = new Backdrop(this, BACKDROPS[index] ?? 0);
    this.dust = new SpaceDust(this);
    this.worldRenderer = new WorldRenderer(this, world);
    this.hazards = new HazardRenderer(this, world);
    this.props = new StoryProps(this, mission);
    this.stage = mission.stage && new StageProps(this, mission.stage);
    this.titan = index === 0 ? new TitanBelow(this) : null;
    this.effects = new EffectsRenderer(this, world, profile.settings);
    this.wrecks = new WreckRenderer(this, world, (x, y, size) => this.effects.burn(x, y, size));
    const cam = this.cameras.main;
    cam.setBackgroundColor('#05060f');
    this.feel = new CameraDirector(cam, world, profile.settings);
    this.feel.view = CAMERA.flight.view;
    if (index === 0) this.feel.lift = CALL_LIFT;
    this.feel.startFrom(index === 0 ? HANDOVER.zoom : LAUNCH_HANDOVER.zoom);
    this.sound_ = new BattleAudio(world, () => cam.worldView, false);
    this.ambience = new Ambience();

    this.session = {
      index, entry, world, mission, input, camera: cam, profile, store, paused: false,
      leave: () => {
        this.scene.stop('landing');
        this.scene.stop('missionHud');
        this.scene.start('menu', { store, profile });
      },
      epilogue: violet ? (paid) => {
        this.scene.stop('missionHud');
        this.scene.start('deckStory', { store, profile, after: { world, paid } });
      } : three && ((paid) => {
        this.scene.stop('missionHud');
        this.scene.start('hangarStory', { store, profile, after: { world, bill: three.bill, paid } });
      }),
      retry: () => {
        this.scene.stop('missionHud');
        const next: Again | undefined = three || violet ? { ...(three && { bill: three.bill }), form: mission.monitor.form, ease: defeats.ease(index), part: mission.part } : undefined;
        this.scene.start('mission', { store, profile, index, again: next });
      },
    };
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.scene.stop('seat');
      mission.destroy();
      this.feel.destroy();
      this.sound_.destroy();
      this.ambience.destroy();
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
      this.playScore(mission.score, mission.abrupt);
      this.lookOut(mission);
      if (mission.landing !== null && !this.scene.isActive('landing')) this.land(cam);
    }
    this.feel.update(realDt, paused);
    this.worldRenderer.render();
    this.hazards.render(paused ? 0 : realDt * this.feel.timeScale);
    this.stage?.render(paused ? 0 : realDt * this.feel.timeScale);
    this.titan?.update(cam, paused ? 0 : realDt);
    this.props.render(paused ? 0 : realDt, cam.worldView);
    this.wrecks.render(paused ? 0 : realDt * this.feel.timeScale);
    this.effects.update(realDt, paused ? 0 : this.feel.timeScale);
    this.backdrop.update(cam);
    this.dust.update(cam, realDt);
    this.sound_.update(realDt, paused);
    this.ambience.update(this.score === null, paused);
  }

  /** Through the pilot's visor, for as long as the mission says so. */
  private lookOut(mission: StoryMission): void {
    const on = this.scene.isActive('seat');
    if (mission.seat === null) {
      if (on) this.scene.stop('seat');
    } else if (!on) {
      const { profile, index } = this.session;
      const data: SeatData = { time: () => mission.seat ?? Infinity, onSkip: profile.story.completed > index ? () => mission.skipSeat() : null };
      this.scene.launch('seat', data);
      // The pilot thinks out loud: the words stand over it.
      this.scene.bringToTop('seat');
      this.scene.bringToTop('missionHud');
    }
  }

  /** Hands the picture over to the landing, exactly as it is now. */
  private land(cam: Phaser.Cameras.Scene2D.Camera): void {
    const { world, mission } = this.session;
    const p = world.player;
    const data: LandingData = {
      tier: p.def.tier ?? 0, time: () => mission.landing ?? 0,
      start: { bearing: mission.home.bearing, heading: p.angle, zoom: cam.zoom, offset: { x: (p.x - cam.midPoint.x) * cam.zoom, y: (p.y - cam.midPoint.y) * cam.zoom } },
    };
    this.scene.launch('landing', data);
    this.worldRenderer.showShips = false;
  }

  private playScore(score: Score | null, abrupt: boolean): void {
    if (score === this.score) return;
    this.score = score;
    if (score === null && abrupt) music.cut();
    else music.play(score);
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.backdrop.resize(size.width, size.height);
  }
}
