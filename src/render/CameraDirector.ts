/**
 * Game-feel camera work and time control:
 *
 * - Follow: the camera eases toward the player every frame (no tweens, so it
 *   never snaps when another effect starts or ends).
 * - Look-ahead: the camera leans the way the ship moves and pulls back a touch
 *   with speed, so the ship shifts in the frame instead of being nailed to it.
 * - Close view: the player's own zoom choice. The camera sits much closer and
 *   follows harder, trading sight of what's coming for speed and detail.
 * - Kill cam: the few kills worth watching (render/KillMoments.ts) play out
 *   slowly, with the camera on them. Nothing can hurt the squad meanwhile, a
 *   tap ends it, and Settings can switch it off.
 * - Hit-stop: a few milliseconds of near-freeze on heavy impacts.
 * - Victory slow-mo: the level's final moments play out slowly.
 *
 * Time scale and zoom both ease toward their targets, so slow-motion fades in
 * and out instead of switching. The battle scene steps the simulation with
 * `timeScale`-shortened steps every frame, so slowed motion stays fluid.
 */
import type Phaser from 'phaser';
import { smooth } from '../core/ease';
import { approach, clamp, dist, lerp } from '../core/math';
import type { SimEvents } from '../sim/events';
import type { World } from '../sim/World';
import { KillMoments, SHOTS, type Shot } from './KillMoments';

export const CLOSE_VIEW_ZOOM = 1.8;
/** In the close view the kill cam still moves in, but only a little further. */
const CLOSE_SHOT = 1.4;
/** Simulated seconds of safety after a moment, to find one's bearings. */
const SAFE_AFTER = 0.5;
const HIT_STOP_SCALE = 0.05;
const HIT_STOP_MAX_MS = 120;
const VICTORY_SCALE = 0.3;

/** Easing rates (per second; higher is snappier). */
const FOLLOW_RATE = 5.5;
const FOLLOW_RATE_CLOSE = 11;
/** Seconds of travel the camera looks ahead, how fast it gets there, and its limits (world units). */
const LOOK_AHEAD = 0.3;
const LOOK_RATE = 2.4;
const LOOK_MAX_X = 170;
const LOOK_MAX_Y = 95;
/** Share of zoom given up at full speed. */
const SPEED_PULL = 0.07;
const SETTLE_SECONDS = 2.6;
const FOCUS_RATE = 3.2;
const ZOOM_IN_RATE = 3.5;
const ZOOM_OUT_RATE = 2.6;
const SLOW_IN_RATE = 10;
const SLOW_OUT_RATE = 3;

export interface FeelSettings {
  killCam: boolean;
  hitStop: boolean;
  closeView: boolean;
}

interface Target {
  x: number;
  y: number;
}

export class CameraDirector {
  /** Story missions: hold time at this speed until set back to null. */
  slowTo: number | null = null;
  /** Story missions: how far above the middle of the screen the ship is held, in world units. Negative: below. */
  lift = 0;
  /** Story missions: how close the camera sits, and how much further it leans the way the ship flies. */
  view = 1;
  reach = 1;
  private killCamLeft = 0;
  private readonly moments = new KillMoments();
  private shot: Shot = SHOTS.story;
  private hulk: Target | null = null;
  private hitStopLeft = 0;
  private killFocus: Target = { x: 0, y: 0 };
  private scale = 1;
  private zoom = 1;
  /** Easing out of a picture given by `startFrom`: its zoom, and 0..1. */
  private from = 1;
  private settled = 1;
  private lookX = 0;
  private lookY = 0;
  private cx: number;
  private cy: number;
  private readonly offs: (() => void)[] = [];

  constructor(
    private readonly camera: Phaser.Cameras.Scene2D.Camera,
    private readonly world: World,
    private readonly settings: FeelSettings,
  ) {
    this.cx = world.player.x;
    this.cy = world.player.y;
    camera.centerOn(this.cx, this.cy);
    this.offs.push(
      world.bus.on('killCam', (e) => this.killCam(e)),
      world.bus.on('levelStarted', () => this.moments.newLevel()),
      world.bus.on('hitStop', (e) => {
        if (this.settings.hitStop) this.hitStopLeft = Math.min(HIT_STOP_MAX_MS, Math.max(this.hitStopLeft * 1000, e.ms)) / 1000;
      }),
    );
  }

  destroy(): void {
    this.offs.forEach((off) => off());
  }

  /** Simulation time multiplier for this frame (eased). */
  get timeScale(): number {
    return this.hitStopLeft > 0 ? HIT_STOP_SCALE : this.scale;
  }

  /** Starts on a picture that is already on screen (ship in the middle, at this zoom) and eases out of it. */
  startFrom(zoom: number): void {
    this.from = zoom;
    this.settled = 0;
    this.zoom = this.view;
    this.cy = this.world.player.y + this.lift;
  }

  /** Advance timers and the camera by real (unscaled) time. */
  update(realDt: number, paused: boolean): void {
    if (!paused) {
      if (this.hitStopLeft > 0) this.hitStopLeft -= realDt;
      this.moments.tick(realDt);
      if (this.killCamLeft > 0) this.killCamLeft -= realDt;
      const target = this.targetScale();
      this.scale = approach(this.scale, target, target < this.scale ? SLOW_IN_RATE : SLOW_OUT_RATE, realDt);
      if (Math.abs(this.scale - target) < 0.004) this.scale = target;
    }
    this.moveCamera(realDt);
  }

  private targetScale(): number {
    if (this.killCamLeft > 0) return this.shot.scale;
    if (this.slowTo !== null) return this.slowTo;
    if (this.world.level.phase === 'victory') return VICTORY_SCALE;
    return 1;
  }

  private moveCamera(dt: number): void {
    const p = this.world.player;
    const framing = this.killCamLeft > 0;
    const close = this.settings.closeView;
    const killZoom = close ? this.shot.zoom * CLOSE_SHOT : Math.max(this.shot.zoom, this.view * 1.25);
    const flying = p.status === 'active';
    this.lookX = approach(this.lookX, flying ? clamp(p.vx * LOOK_AHEAD * this.reach, -LOOK_MAX_X * this.reach, LOOK_MAX_X * this.reach) : 0, LOOK_RATE, dt);
    this.lookY = approach(this.lookY, flying ? clamp(p.vy * LOOK_AHEAD * this.reach, -LOOK_MAX_Y * this.reach, LOOK_MAX_Y * this.reach) : 0, LOOK_RATE, dt);
    const pull = flying ? 1 - SPEED_PULL * Math.min(1, Math.hypot(p.vx, p.vy) / p.def.speed) : 1;
    // A burning hulk keeps drifting: stay on it.
    if (framing && this.hulk) this.killFocus = { x: this.hulk.x, y: this.hulk.y };
    const { share } = this.shot;
    const tx = framing ? lerp(p.x, this.killFocus.x, share) : p.x + this.lookX;
    const ty = framing ? lerp(p.y, this.killFocus.y, share) : p.y + this.lookY + this.lift;
    const rate = framing ? FOCUS_RATE : close ? FOLLOW_RATE_CLOSE : FOLLOW_RATE;
    this.cx = approach(this.cx, tx, rate, dt);
    this.cy = approach(this.cy, ty, rate, dt);
    const tz = framing ? killZoom : (close ? CLOSE_VIEW_ZOOM : this.view) * pull;
    this.zoom = approach(this.zoom, tz, tz > this.zoom ? ZOOM_IN_RATE : ZOOM_OUT_RATE, dt);
    if (Math.abs(this.zoom - tz) < 0.001) this.zoom = tz;
    if (this.settled >= 1) {
      this.camera.setZoom(this.zoom);
      this.camera.centerOn(this.cx, this.cy);
      return;
    }
    this.settled = Math.min(1, this.settled + dt / SETTLE_SECONDS);
    const k = smooth(this.settled);
    this.camera.setZoom(lerp(this.from, this.zoom, k));
    this.camera.centerOn(lerp(p.x, this.cx, k), lerp(p.y, this.cy, k));
  }

  /** The player has seen enough. */
  skip(): void {
    this.killCamLeft = 0;
  }

  private killCam(e: SimEvents['killCam']): void {
    if (!this.settings.killCam || this.killCamLeft > 0 || !this.moments.allow(e.reason, this.world.level.boss !== null)) return;
    this.shot = SHOTS[e.reason];
    this.killCamLeft = this.shot.seconds;
    this.world.calm = Math.max(this.world.calm, this.shot.seconds * this.shot.scale + SAFE_AFTER);
    // The hulk is made right after the cue; a short look is enough to find it.
    this.hulk = null;
    queueMicrotask(() => (this.hulk = this.world.hulks.find((h) => dist(h.x, h.y, e.x, e.y) < 60) ?? null));
    this.world.bus.emit('moment', { title: this.shot.title, note: e.note ?? '', seconds: this.shot.seconds });
    this.killFocus = { x: e.x, y: e.y };
  }
}
