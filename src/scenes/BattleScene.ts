/**
 * BattleScene: hosts the World simulation and draws it.
 *
 * - Steps the simulation at 60 Hz of real time. During slow motion (kill cam,
 *   hit-stop, victory) each step is shortened by the CameraDirector's time
 *   scale instead of skipping steps, so slowed movement stays fluid.
 * - CameraDirector eases the camera after the player and into kill-cam shots.
 * - Launches HudScene on top for controls and overlays.
 * - Writes progress back to the profile when a level ends or fails.
 *
 * See docs/WORKFLOW.md for the frame flow.
 */
import Phaser from 'phaser';
import { BattleAudio } from '../audio/BattleAudio';
import { InputHub } from '../input/InputHub';
import { KeyboardControls } from '../input/KeyboardControls';
import { launchLineup, removeShip, shipDefFor } from '../meta/fleet';
import { factsOf, settleOrder } from '../meta/orders';
import { addToRecord } from '../platform/pilot';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Backdrop } from '../render/Backdrop';
import { CameraDirector } from '../render/CameraDirector';
import { EffectsRenderer } from '../render/EffectsRenderer';
import { BATTLE_BACKGROUNDS } from '../render/textures';
import { SpaceDust } from '../render/SpaceDust';
import { HazardRenderer } from '../render/HazardRenderer';
import { WorldRenderer } from '../render/WorldRenderer';
import { createShip, loadSpecials } from '../sim/factory';
import { DONE, TRAINING_STEP } from '../tutorial/steps';
import { World } from '../sim/World';
import { music } from '../audio/Music';
import type { BattleSession } from './BattleSession';
import { FixedStep, unzoomedView } from './FixedStep';
import type { RunMode } from './FleetScene';

export interface BattleData {
  store: SaveStore<Profile>;
  profile: Profile;
  mode: RunMode;
  /** Launched from the hangar, without the doors. */
  flyIn?: boolean;
}

export class BattleScene extends Phaser.Scene {
  private world!: World;
  private session!: BattleSession;
  private worldRenderer!: WorldRenderer;
  private hazards!: HazardRenderer;
  private effects!: EffectsRenderer;
  private backdrop!: Backdrop;
  private dust!: SpaceDust;
  private feel!: CameraDirector;
  private sound_!: BattleAudio;
  private clock = new FixedStep();
  private data_!: BattleData;
  /** Level number whose results were already saved (once per level or failure). */
  private committedFor = -1;

  constructor() {
    super('battle');
  }

  create(data: BattleData): void {
    this.data_ = data;
    this.clock = new FixedStep();
    this.committedFor = -1;
    const p = data.profile;
    const lineup = launchLineup(p);
    if (!lineup) {
      this.scene.start('fleet', { store: data.store, profile: p, mode: data.mode });
      return;
    }
    const endless = data.mode === 'endless';
    // The recruit's first launch is the training range, unless the story has taught them to fly already.
    if (p.tutorial.step === TRAINING_STEP && p.story.completed > 0) p.tutorial.step = DONE;
    const training = !endless && p.tutorial.step === TRAINING_STEP;
    const entry = (s: typeof lineup.lead) => ({ def: shipDefFor(s, p.specials[s.type].loadout), fleetUid: s.uid });

    this.world = new World({
      leadShip: entry(lineup.lead),
      squad: lineup.squad.map(entry),
      level: endless || training ? 1 : p.level,
      mode: p.settings.mode,
      emergencyCalls: p.settings.emergencyCalls,
      skill: p.skill,
      tech: p.tech,
      now: Date.now(),
      supply: p.supply,
      endless,
      training,
      hazards: true,
    });
    // Packed power-ups now belong to this battle; whatever is left goes back on save.
    p.supply = [];
    const input = new InputHub();
    input.add(new KeyboardControls(this));

    this.backdrop = new Backdrop(this, (this.world.level.number - 1) % BATTLE_BACKGROUNDS);
    this.dust = new SpaceDust(this);
    this.worldRenderer = new WorldRenderer(this, this.world);
    this.hazards = new HazardRenderer(this, this.world);
    this.effects = new EffectsRenderer(this, this.world, p.settings);

    const cam = this.cameras.main;
    cam.setBackgroundColor('#05060f');
    this.feel = new CameraDirector(cam, this.world, p.settings);
    this.sound_ = new BattleAudio(this.world, () => cam.worldView);

    this.session = {
      world: this.world,
      input,
      camera: cam,
      profile: p,
      store: data.store,
      mode: data.mode,
      paused: false,
      flyIn: data.flyIn ?? false,
      order: null,
      setPaused: (paused) => this.setPaused(paused),
      restart: () => this.restartBattle(),
      leave: (to) => this.leave(to),
      openFleet: () => this.openFleet(),
      checkpoint: () => this.checkpoint(),
      commit: () => this.commitProgress(),
    };

    const bus = this.world.bus;
    bus.on('levelComplete', () => this.commitProgress());
    bus.on('levelStarted', (e) => this.backdrop.setBackground((e.level - 1) % BATTLE_BACKGROUNDS));
    bus.on('shipLost', (e) => {
      // Lost out of comms range: gone from the fleet for good.
      const ship = this.world.ships.find((s) => s.id === e.id);
      if (ship?.fleetUid != null) removeShip(p, ship.fleetUid);
      data.store.save(p);
    });

    // Back from a mid-level Fleet visit: pick up repairs, upgrades and new wingmen.
    this.events.on('wake', () => {
      this.refreshFromProfile();
      music.play('battle');
    });
    this.events.on('fleetDone', (advance: boolean) => {
      this.scene.wake();
      this.scene.wake('hud');
      if (advance) this.world.advance();
    });

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.feel.destroy();
      this.sound_.destroy();
    });
    // A restart comes back through the doors.
    data.flyIn = false;
    this.scene.launch('hud', this.session);
  }

  override update(_time: number, deltaMs: number): void {
    if (!this.world) return;
    const realDt = Math.min(0.1, deltaMs / 1000);
    const paused = this.session.paused;
    if (!paused) {
      const view = unzoomedView(this.cameras.main);
      this.clock.run(realDt, this.feel.timeScale, (dt) => this.world.step({ dt, intent: this.session.input.read(), view }));
    }
    this.feel.update(realDt, paused);
    this.worldRenderer.render();
    this.hazards.render(paused ? 0 : realDt * this.feel.timeScale);
    this.effects.update(realDt);
    this.backdrop.update(this.cameras.main);
    this.dust.update(this.cameras.main, realDt);
    this.sound_.update(realDt, paused);
    if (this.world.outcome === 'lost') this.commitProgress();
  }

  /** Writes the battle's results into the profile once per level end or failure. */
  private commitProgress(): void {
    const p = this.data_.profile;
    const w = this.world;
    if (this.committedFor === w.level.number) return;
    this.committedFor = w.level.number;
    const cleared = w.level.phase === 'complete' || w.result?.report.outcome === 'cleared';
    if (w.outcome === 'running' && !cleared) {
      // Walked out of training: nothing to keep.
      this.syncFleet();
      this.data_.store.save(p);
      return;
    }
    if (w.result?.report.outcome === 'forfeit') {
      // Given up: nothing earned counts, but Alien Tech spent on revives stays spent.
      p.tech = Math.max(0, Math.min(p.tech, Math.round(w.tech)));
      this.syncFleet();
      this.data_.store.save(p);
      return;
    }
    p.exp += Math.max(0, Math.round(w.stats.expEarned));
    if (!w.training) {
      this.session.order = settleOrder(p, factsOf(w), cleared, w.rng);
      addToRecord(p.record, {
        outcome: cleared ? 'cleared' : 'failed', kills: w.stats.kills, bestChain: w.stats.bestMultiKill,
        shipsLost: w.stats.shipsLost, seconds: w.time - w.stats.startTime,
      });
    }
    p.tech = Math.max(0, Math.round(w.tech));
    if (w.endless) {
      p.endlessBest = Math.max(p.endlessBest, cleared ? w.level.number : w.level.number - 1);
    } else if (cleared && !w.training) {
      p.level = w.level.number + 1;
      p.bestLevel = Math.max(p.bestLevel, p.level);
    }
    this.syncFleet();
    this.data_.store.save(p);
  }

  /** The app is going to the background and may be closed there: keep supplies, wrecks and Alien Tech spent so far. */
  private checkpoint(): void {
    const p = this.data_.profile;
    // Once the level's result is saved, the profile is already ahead of the battle.
    if (this.committedFor === this.world.level.number) return;
    this.syncFleet();
    p.tech = Math.max(0, Math.min(p.tech, Math.round(this.world.tech)));
    this.data_.store.save(p);
  }

  /** Copies wrecks, repairs and unused supplies from the battle back to the profile. */
  private syncFleet(): void {
    const p = this.data_.profile;
    for (const s of this.world.ships) {
      const owned = p.fleet.find((f) => f.uid === s.fleetUid);
      if (owned) owned.wrecked = s.status === 'wrecked';
    }
    p.supply = [...this.world.supply];
  }

  private setPaused(paused: boolean): void {
    this.session.paused = paused;
    if (paused) {
      this.tweens.pauseAll();
      if (this.world.level.phase === 'combat') this.world.director.markInterrupted();
    } else {
      this.tweens.resumeAll();
    }
  }

  private restartBattle(): void {
    this.scene.stop('hud');
    this.scene.restart(this.data_);
  }

/** Pre-boss break: the battle sleeps while the Fleet is open on top. */
  private openFleet(): void {
    const p = this.data_.profile;
    this.syncFleet();
    // The Fleet spends from the profile, so hand it the battle's balance (taken back on return).
    p.tech = Math.max(0, Math.round(this.world.tech));
    this.data_.store.save(p);
    this.sound_.silence();
    this.scene.sleep('hud');
    this.scene.launch('fleet', { store: this.data_.store, profile: p, mode: this.data_.mode, resume: true });
    this.scene.sleep();
  }

  /** Applies Fleet changes made mid-level to the ships in this battle. */
  private refreshFromProfile(): void {
    const p = this.data_.profile;
    const w = this.world;
    for (const s of w.ships) {
      if (s.fleetUid === null) continue;
      const owned = p.fleet.find((f) => f.uid === s.fleetUid);
      if (!owned) {
        if (s !== w.player) {
          s.status = 'scrapped';
          s.alive = false;
        }
        continue;
      }
      const frac = s.hull / s.maxHull;
      s.def = shipDefFor(owned, p.specials[owned.type].loadout);
      s.specials = loadSpecials(s.def.specials ?? [], s.specials);
      s.maxHull = s.def.hull;
      if (s.status === 'wrecked' && !owned.wrecked) {
        s.status = 'docked';
        s.hull = s.maxHull;
      } else {
        s.hull = s.maxHull * frac;
      }
    }
    // Wingmen added to the squad join the hangar.
    for (const uid of p.lineup.squad) {
      const owned = p.fleet.find((f) => f.uid === uid);
      if (!owned || owned.wrecked || w.ships.some((s) => s.fleetUid === uid)) continue;
      w.ships.push(createShip(w.newId(), shipDefFor(owned, p.specials[owned.type].loadout), 0, 0, w.ships.length - 1, uid));
    }
    w.tech = p.tech;
    // Packed power-ups may have changed too.
    w.supply.splice(0, w.supply.length, ...p.supply);
    p.supply = [];
  }

  /**
   * Back to the menu or the Fleet. The HUD has already closed the blast doors
   * and committed the result; this only switches scenes, so it never waits on
   * a tween in this scene (they are frozen while the game is paused).
   */
  private leave(to: 'menu' | 'fleet'): void {
    const mode = this.data_.mode;
    this.scene.stop('hud');
    this.scene.start(to, { store: this.data_.store, profile: this.data_.profile, mode });
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.backdrop.resize(size.width, size.height);
  }
}
