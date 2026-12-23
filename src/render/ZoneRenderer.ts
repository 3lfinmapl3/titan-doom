/** Draws what specials leave in the world (rings, beams, wells, fire, mines, blades). Read-only toward the World. */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import type { Zone } from '../sim/types';
import type { World } from '../sim/World';
import { SpritePool } from './SpritePool';
import { TEX } from './textures';

const FIRE = 0xff8a2a;

/** What the hit does decides the colour; otherwise it is the ship's own. */
const colorOf = (z: Zone): number => (z.touch.stun ? 0xaef0ff : z.touch.burn || z.kind === 'fire' ? FIRE : z.color);

export class ZoneRenderer {
  private readonly glows: SpritePool;
  private readonly rings: SpritePool;
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, private readonly world: World) {
    this.glows = new SpritePool(scene, DEPTH.pools, Phaser.BlendModes.ADD);
    this.rings = new SpritePool(scene, DEPTH.effects - 1, Phaser.BlendModes.ADD);
    this.g = scene.add.graphics().setDepth(DEPTH.projectiles - 1).setBlendMode(Phaser.BlendModes.ADD);
  }

  render(t: number): void {
    this.g.clear();
    this.glows.begin();
    this.rings.begin();
    for (const z of this.world.zones) {
      // Fades in fast and out over the last moments.
      const fade = Math.min(1, z.age / 0.08, (z.life - z.age) / Math.min(0.3, z.life * 0.4));
      if (fade > 0) this.draw(z, Math.max(0, fade), t);
    }
    this.glows.end();
    this.rings.end();
  }

  private glow(id: number, x: number, y: number, size: number, color: number, alpha: number): void {
    this.glows.get(id, TEX.glow).img.setPosition(x, y).setDisplaySize(size, size).setTint(color).setAlpha(alpha);
  }

  private draw(z: Zone, fade: number, t: number): void {
    const g = this.g;
    const color = colorOf(z);
    switch (z.kind) {
      case 'wave': {
        const k = Math.min(1, z.age / z.life);
        const r = Math.max(10, z.radius * k);
        const a = Math.min(1, (1 - k) * 2.2);
        this.rings.get(z.id, TEX.ring).img.setPosition(z.x, z.y).setTint(color).setDisplaySize(r * 2.25, r * 2.25).setAlpha(a);
        this.glow(z.id, z.x, z.y, r * 2.1, color, 0.16 * a);
        for (const [line, alpha] of [[34, 0.12], [14, 0.3], [4, 0.95]] as const) g.lineStyle(line, line < 5 ? 0xffffff : color, alpha * a).strokeCircle(z.x, z.y, r);
        return;
      }
      case 'ram': {
        this.glow(z.id, z.x, z.y, z.radius * 3, color, 0.75 * fade);
        const s = this.world.ships.find((x) => x.id === z.follow);
        if (!s) return;
        const a = Math.atan2(s.vy, s.vx);
        // Bow wave.
        for (const [line, alpha] of [[18, 0.25], [6, 0.9]] as const) {
          g.lineStyle(line, line < 10 ? 0xffffff : color, alpha * fade).beginPath();
          g.arc(z.x - Math.cos(a) * 30, z.y - Math.sin(a) * 30, z.radius * 0.8, a - 0.9, a + 0.9);
          g.strokePath();
        }
        return;
      }
      case 'beam': {
        const x2 = z.x + Math.cos(z.angle) * z.radius;
        const y2 = z.y + Math.sin(z.angle) * z.radius;
        const w = z.width * fade * (1 + 0.08 * Math.sin(t * 60));
        for (const [k, alpha, c] of [[1.5, 0.14, color], [1, 0.28, color], [0.55, 0.5, color], [0.25, 0.95, 0xffffff]] as const) {
          g.lineStyle(w * k, c, alpha * fade).lineBetween(z.x, z.y, x2, y2);
        }
        this.glow(z.id, z.x, z.y, z.width * 3, color, 0.6 * fade);
        return;
      }
      case 'well': {
        this.glow(z.id, z.x, z.y, z.radius * 2, color, 0.32 * fade);
        // Matter spiralling in.
        for (let arm = 0; arm < 5; arm++) {
          const at = (k: number): [number, number] => {
            const a = (arm / 5) * Math.PI * 2 + t * 4 + k * 3.4;
            const r = z.radius * (0.95 - 0.83 * k);
            return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r];
          };
          // Faint and broad at the rim, bright and tight at the middle.
          for (let i = 0; i < 30; i++) {
            const k = i / 30;
            g.lineStyle(16 - 9 * k, arm % 2 ? 0xffffff : color, 0.45 * k * fade).lineBetween(...at(k), ...at(k + 1 / 30));
          }
        }
        g.lineStyle(6, 0xffffff, 0.8 * fade).strokeCircle(z.x, z.y, z.radius * (0.11 + 0.015 * Math.sin(t * 20)));
        return;
      }
      case 'fire': {
        const f = (n: number) => 1 + 0.12 * Math.sin(t * (9 + n * 3) + z.id * 1.7 + n);
        this.glow(z.id * 4, z.x, z.y, z.radius * 2.2 * f(0), 0xff5a1a, 0.5 * fade);
        for (let i = 1; i < 4; i++) {
          const a = z.id + i * 2.1 + t * 0.6;
          this.glow(z.id * 4 + i, z.x + Math.cos(a) * z.radius * 0.38, z.y + Math.sin(a) * z.radius * 0.38, z.radius * 0.9 * f(i), 0xffc24a, 0.45 * fade * f(i + 2));
        }
        return;
      }
      case 'mine': {
        const blink = Math.sin(t * 7 + z.id) > 0.3 ? 1 : 0.3;
        this.glow(z.id, z.x, z.y, 80, color, (0.3 + 0.5 * blink) * fade);
        g.lineStyle(3, color, 0.9 * fade).strokeCircle(z.x, z.y, 15);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + z.id;
          g.lineBetween(z.x + Math.cos(a) * 15, z.y + Math.sin(a) * 15, z.x + Math.cos(a) * 23, z.y + Math.sin(a) * 23);
        }
        g.fillStyle(0xffffff, blink * fade).fillCircle(z.x, z.y, 6);
        g.lineStyle(1.5, color, 0.16 * fade).strokeCircle(z.x, z.y, z.radius * 0.45);
        return;
      }
      case 'orbit': {
        this.glow(z.id * 8, z.x, z.y, z.radius * 2.1, color, 0.2 * fade);
        g.lineStyle(2, color, 0.35 * fade).strokeCircle(z.x, z.y, z.radius);
        const n = z.blades || 4;
        const r = z.blades ? z.radius * 0.8 : z.radius * 0.92;
        for (let i = 0; i < n; i++) {
          const a = z.angle + (i / n) * Math.PI * 2;
          // Each blade drags a short arc of light.
          for (const [line, alpha, back] of [[z.blades ? 20 : 10, 0.18, 0.75], [5, 0.7, 0.45]] as const) {
            g.lineStyle(line, color, alpha * fade).beginPath();
            g.arc(z.x, z.y, r, a - back, a);
            g.strokePath();
          }
          if (z.blades > 0 && i < 7) this.glow(z.id * 8 + i + 1, z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, z.blades <= 2 ? 170 : 100, 0xffffff, 0.95 * fade);
        }
        return;
      }
    }
  }
}
