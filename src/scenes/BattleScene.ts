/**
 * BattleScene: hosts the World simulation and draws it.
 *
 * - Steps the simulation at a fixed 60 Hz, scaled by the CameraDirector's
 *   time scale (kill cam, hit-stop, victory slow-mo).
 * - Camera follows the player with a little lag.
 * - Launches HudScene on top for controls and overlays.
 * - Writes progress back to the profile when a level ends or fails.
 *
 * See docs/WORKFLOW.md for the frame flow.
 */
import Phaser from 'phaser';
import type { ShipId } from '../config/ships';
import { InputHub } from '../input/InputHub';
import { KeyboardControls } from '../input/KeyboardControls';
import { availableShips, type Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Backdrop } from '../render/Backdrop';
import { CameraDirector } from '../render/CameraDirector';
import { EffectsRenderer } from '../render/EffectsRenderer';
import { WorldRenderer } from '../render/WorldRenderer';
import { World } from '../sim/World';
import type { BattleSession } from './BattleSession';

const STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 5;

export interface BattleData {
  store: SaveStore<Profile>;
  profile: Profile;
  shipId: ShipId;
}

export class BattleScene extends Phaser.Scene {
  private world!: World;
  private session!: BattleSession;
  private worldRenderer!: WorldRenderer;
  private effects!: EffectsRenderer;
  private backdrop!: Backdrop;
  private feel!: CameraDirector;
  private accumulator = 0;
  private data_!: BattleData;
  /** Level number whose results were already saved (once per level or failure). */
  private committedFor = -1;

  constructor() {
    super('battle');
  }

  create(data: BattleData): void {
    this.data_ = data;
    this.accumulator = 0;
    this.committedFor = -1;
    const p = data.profile;
    const ships = availableShips(p);
    const lead = ships.includes(data.shipId) ? data.shipId : ships[0] ?? 'falcon';

    this.world = new World({
      leadShip: lead,
      squad: ships.filter((s) => s !== lead),
      level: p.level,
      mode: p.settings.mode,
      emergencyCalls: p.settings.emergencyCalls,
      skill: p.skill,
      tech: p.tech,
      now: Date.now(),
    });
    const input = new InputHub();
    input.add(new KeyboardControls(this));

    this.backdrop = new Backdrop(this, (p.level - 1) % 3);
    this.worldRenderer = new WorldRenderer(this, this.world);
    this.effects = new EffectsRenderer(this, this.world, { screenShake: p.settings.screenShake });

    const cam = this.cameras.main;
    cam.setBackgroundColor('#05060f');
    cam.startFollow(this.worldRenderer.playerAnchor, true, 0.09, 0.09);
    this.feel = new CameraDirector(cam, this.worldRenderer.playerAnchor, this.world, p.settings);

    this.session = {
      world: this.world,
      input,
      camera: cam,
      profile: p,
      store: data.store,
      paused: false,
      setPaused: (paused) => this.setPaused(paused),
      restart: (shipId) => this.restartBattle(shipId),
      commit: () => this.commitProgress(),
    };

    const bus = this.world.bus;
    bus.on('levelComplete', () => this.commitProgress());
    bus.on('shipLost', (e) => {
      const ship = this.world.ships.find((s) => s.id === e.id);
      if (ship && !p.scrapped.includes(ship.def.id)) p.scrapped.push(ship.def.id);
      data.store.save(p);
    });

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.feel.destroy();
    });
    this.scene.launch('hud', this.session);
  }

  override update(_time: number, deltaMs: number): void {
    const realDt = Math.min(0.1, deltaMs / 1000);
    this.worldRenderer.render();
    this.effects.update(realDt);
    this.backdrop.update(this.cameras.main);
    if (this.session.paused) return;

    this.feel.update(realDt);
    this.accumulator += realDt * this.feel.timeScale;
    // Spawning uses the unzoomed view so portals stay off-screen after a kill-cam zoom.
    const cam = this.cameras.main;
    const view = { x: cam.midPoint.x - cam.width / 2, y: cam.midPoint.y - cam.height / 2, width: cam.width, height: cam.height };
    let steps = 0;
    while (this.accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
      this.world.step({ dt: STEP, intent: this.session.input.read(), view });
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0; // device too slow: drop time rather than spiral

    if (this.world.outcome === 'lost') this.commitProgress();
  }

  /** Writes the battle's results into the profile once per level end or failure. */
  private commitProgress(): void {
    const p = this.data_.profile;
    const w = this.world;
    if (this.committedFor === w.level.number) return;
    this.committedFor = w.level.number;
    p.exp += Math.max(0, w.stats.expEarned);
    p.tech = Math.max(0, Math.round(w.tech));
    if (w.level.phase === 'complete') {
      p.level = w.level.number + 1;
      p.bestLevel = Math.max(p.bestLevel, p.level);
    }
    p.lastShip = w.player.def.id;
    this.data_.store.save(p);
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

  private restartBattle(shipId?: ShipId): void {
    const next = shipId ?? this.world.player.def.id;
    const p = this.data_.profile;
    p.lastShip = next;
    this.data_.store.save(p);
    this.scene.stop('hud');
    this.scene.restart({ ...this.data_, shipId: next });
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.backdrop.resize(size.width, size.height);
  }
}
