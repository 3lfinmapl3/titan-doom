/**
 * Game-feel camera work and time control:
 *
 * - Kill cam: on a dramatic kill the game drops to slow motion and the camera
 *   zooms toward the kill, then eases back. At most once every KILL_CAM_COOLDOWN
 *   seconds, and it can be switched off in Settings.
 * - Hit-stop: a few milliseconds of near-freeze on heavy impacts.
 * - Victory slow-mo: the level's final moments play out slowly.
 *
 * The battle scene multiplies its simulation time by `timeScale`.
 */
import Phaser from 'phaser';
import type { SimEvents } from '../sim/events';
import type { World } from '../sim/World';

const KILL_CAM_COOLDOWN = 12;
const KILL_CAM_SECONDS = 1.1; // real time
const KILL_CAM_SCALE = 0.22;
const KILL_CAM_ZOOM = 1.6;
const HIT_STOP_SCALE = 0.05;
const HIT_STOP_MAX_MS = 120;
const VICTORY_SCALE = 0.3;

export interface FeelSettings {
  killCam: boolean;
  hitStop: boolean;
}

export class CameraDirector {
  private killCamLeft = 0;
  private killCamCooldown = 4;
  private hitStopLeft = 0;
  private readonly offs: (() => void)[] = [];

  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly follow: Phaser.GameObjects.Zone,
    private readonly world: World,
    private readonly settings: FeelSettings,
  ) {
    this.offs.push(
      world.bus.on('killCam', (e) => this.killCam(e)),
      world.bus.on('hitStop', (e) => {
        if (this.settings.hitStop) this.hitStopLeft = Math.min(HIT_STOP_MAX_MS, Math.max(this.hitStopLeft, e.ms)) / 1000;
      }),
    );
  }

  destroy(): void {
    this.offs.forEach((off) => off());
  }

  /** Simulation time multiplier for this frame. */
  get timeScale(): number {
    if (this.hitStopLeft > 0) return HIT_STOP_SCALE;
    if (this.killCamLeft > 0) return KILL_CAM_SCALE;
    if (this.world.level.phase === 'victory') return VICTORY_SCALE;
    return 1;
  }

  /** Advance timers by real (unscaled) time. */
  update(realDt: number): void {
    if (this.hitStopLeft > 0) this.hitStopLeft -= realDt;
    if (this.killCamCooldown > 0) this.killCamCooldown -= realDt;
    if (this.killCamLeft > 0) {
      this.killCamLeft -= realDt;
      if (this.killCamLeft <= 0) this.endKillCam();
    }
  }

  private killCam(e: SimEvents['killCam']): void {
    const important = e.reason === 'boss' || e.reason === 'lastKill';
    if (!this.settings.killCam || this.killCamLeft > 0) return;
    if (this.killCamCooldown > 0 && !important) return;
    this.killCamCooldown = KILL_CAM_COOLDOWN;
    this.killCamLeft = KILL_CAM_SECONDS * (important ? 1.4 : 1);

    // Frame both the player and the kill.
    const p = this.world.player;
    const mx = (p.x + e.x) / 2;
    const my = (p.y + e.y) / 2;
    this.camera.stopFollow();
    this.camera.pan(mx, my, 260, 'Cubic.easeOut', true);
    this.camera.zoomTo(KILL_CAM_ZOOM, 260, 'Cubic.easeOut', true);
  }

  private endKillCam(): void {
    this.camera.zoomTo(1, 380, 'Cubic.easeInOut', true);
    this.camera.startFollow(this.follow, true, 0.09, 0.09);
  }
}
