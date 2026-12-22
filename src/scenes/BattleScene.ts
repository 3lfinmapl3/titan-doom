/**
 * BattleScene: hosts the World simulation and draws it.
 *
 * - Steps the simulation at a fixed 60 Hz regardless of frame rate.
 * - Camera follows the player with a little lag.
 * - Launches HudScene on top for controls and overlays.
 *
 * See docs/WORKFLOW.md for the frame flow.
 */
import Phaser from 'phaser';
import type { ShipId } from '../config/ships';
import { InputHub } from '../input/InputHub';
import { KeyboardControls } from '../input/KeyboardControls';
import type { Profile } from '../platform/profile';
import type { SaveStore } from '../platform/SaveStore';
import { Backdrop } from '../render/Backdrop';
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
  private accumulator = 0;

  constructor() {
    super('battle');
  }

  create(data: BattleData): void {
    this.accumulator = 0;
    this.world = new World({ shipId: data.shipId });
    const input = new InputHub();
    input.add(new KeyboardControls(this));

    this.backdrop = new Backdrop(this, Phaser.Math.Between(0, 2));
    this.worldRenderer = new WorldRenderer(this, this.world);
    this.effects = new EffectsRenderer(this, this.world, { screenShake: data.profile.settings.screenShake });

    const cam = this.cameras.main;
    cam.setBackgroundColor('#05060f');
    cam.startFollow(this.worldRenderer.playerAnchor, true, 0.09, 0.09);

    this.session = {
      world: this.world,
      input,
      camera: cam,
      profile: data.profile,
      store: data.store,
      paused: false,
      setPaused: (p) => this.setPaused(p),
      restart: (shipId) => this.restartBattle(data, shipId),
    };

    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));

    this.scene.launch('hud', this.session);
    this.world.bus.on('waveStarted', ({ wave }) => {
      if (wave > data.profile.bestWave) {
        data.profile.bestWave = wave;
        data.store.save(data.profile);
      }
    });
  }

  override update(_time: number, deltaMs: number): void {
    if (this.session.paused) return;
    const dt = Math.min(0.1, deltaMs / 1000);
    this.accumulator += dt;

    const cam = this.cameras.main;
    const view = { x: cam.worldView.x, y: cam.worldView.y, width: cam.worldView.width, height: cam.worldView.height };
    let steps = 0;
    while (this.accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
      this.world.step({ dt: STEP, intent: this.session.input.read(), view });
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0; // device too slow: drop time rather than spiral

    this.worldRenderer.render();
    this.effects.update(dt);
    this.backdrop.update(cam);
  }

  private setPaused(paused: boolean): void {
    this.session.paused = paused;
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  private restartBattle(data: BattleData, shipId?: ShipId): void {
    const next = shipId ?? data.shipId;
    data.profile.lastShip = next;
    data.store.save(data.profile);
    this.scene.stop('hud');
    this.scene.restart({ ...data, shipId: next });
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.backdrop.resize(size.width, size.height);
  }
}
