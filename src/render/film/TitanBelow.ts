/**
 * The Titan's hull under the first seconds of the mission. The opening ends on
 * the Falcon flying over it, seen from straight above; here the same hull goes
 * on sliding by beneath her, until she is out over its torn edge.
 */
import type Phaser from 'phaser';
import { smooth } from '../../core/ease';
import { DEPTH } from '../../config/display';
import { ESCAPE_SECONDS, EscapeFilm, HANDOVER } from '../../story/film/EscapeFilm';
import { FOCAL } from '../../story/film/Lens';
import { TITAN_HULL } from './EscapePicture';
import { HullPlane } from './HullPlane';

/** Distance from where the mission starts to the edge of the hull, and how fast the ship climbs away from it (units/s). */
const EDGE = 3300;
const CLIMB = 38;

export class TitanBelow {
  private hull: HullPlane | null;
  private readonly start: { x: number; y: number };
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.start = new EscapeFilm().exit;
    this.hull = new HullPlane(scene, DEPTH.stars + 5, TITAN_HULL);
  }

  update(cam: Phaser.Cameras.Scene2D.Camera, dt: number): void {
    if (!this.hull) return;
    this.clock += dt;
    // The ship is `ship` above the hull and climbing; the lens is above her by what the zoom says.
    const height = HANDOVER.ship + CLIMB * this.clock * smooth(this.clock / 6);
    const x = this.start.x + cam.midPoint.x;
    const y = this.start.y + cam.midPoint.y;
    const z = height + FOCAL / cam.zoom;
    const north = this.start.y - EDGE;
    // Gone once the edge is well below the picture.
    if (y + (cam.height * 0.75 * z) / FOCAL < north - 300) {
      this.hull.destroy();
      this.hull = null;
      return;
    }
    this.hull.show({ x, y, z, pitch: 0, roll: 0, focal: FOCAL, shiftX: 0, shiftY: 0 }, { time: ESCAPE_SECONDS + this.clock, south: 1e6, north, decal: null, blast: null, shadow: null, alpha: 1 }, cam.zoom);
  }
}
