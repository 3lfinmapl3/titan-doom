/**
 * Draws what is left of dead aliens: big ones burning and tumbling until they
 * go up, the pieces they throw (sim/systems/wreckage.ts), and a few plates
 * from every small one, which are for the eye only. The pieces are painted
 * (assets/v3/fx_wreck_*.png) and take on a little of the alien's colour.
 */
import Phaser from 'phaser';
import { DEPTH } from '../config/display';
import { ALIENS } from '../config/aliens';
import type { World } from '../sim/World';
import { SpritePool } from './SpritePool';
import { SHEETS, alienTexture, TEX } from './textures';

interface Plate {
  id: number;
  color: number;
  piece: number;
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  age: number;
  life: number;
}

const MAX_PLATES = 40;
/** Sprites are drawn nose up; angle 0 points right. */
const UP = Math.PI / 2;
/** Size of a piece, as a share of the alien it came from. */
const SHARE = 0.46;
/** How much of the alien's colour is in its metal. */
const DYE = 0.34;

export class WreckRenderer {
  private readonly bodies: SpritePool;
  private readonly pieces: SpritePool;
  private readonly heat: SpritePool;
  private readonly plates: Plate[] = [];
  private nextId = 1;
  private readonly off: () => void;

  constructor(scene: Phaser.Scene, private readonly world: World, private readonly burn: (x: number, y: number, size: number) => void) {
    this.pieces = new SpritePool(scene, DEPTH.aliens - 1);
    this.bodies = new SpritePool(scene, DEPTH.aliens);
    this.heat = new SpritePool(scene, DEPTH.aliens + 1, Phaser.BlendModes.ADD);
    this.off = world.bus.on('alienKilled', (e) => {
      const def = ALIENS[e.type];
      const a = world.aliens.find((o) => o.id === e.id);
      if (!a || def.big || def.boss || def.deathBlast) return;
      this.throwPlates(def.color, a.x, a.y, a.vx, a.vy, a.angle, def.radius * def.drawScale);
    });
    scene.events.once('shutdown', () => this.off());
  }

  render(dt: number): void {
    this.bodies.begin();
    this.pieces.begin();
    this.heat.begin();
    for (const h of this.world.hulks) {
      const size = h.body.def.radius * h.body.def.drawScale;
      const k = h.age / h.life;
      const shiver = dt > 0 ? size * 0.012 : 0;
      const img = this.bodies.get(h.id, alienTexture(h.body)).img;
      img.setPosition(h.x + (Math.random() - 0.5) * shiver, h.y + (Math.random() - 0.5) * shiver).setRotation(h.angle + UP)
        .setDisplaySize(size, size).setTint(mix(0xffffff, 0x54322a, k));
      this.heat.get(h.id, TEX.glow).img.setPosition(h.x, h.y).setTint(mix(0xff5a1a, 0xffd28a, k)).setDisplaySize(size * (0.5 + k * 0.6), size * (0.5 + k * 0.6)).setAlpha(0.16 + 0.28 * k * k);
      if (dt > 0 && Math.random() < 0.5) this.burn(h.x + (Math.random() - 0.5) * size * 0.4, h.y + (Math.random() - 0.5) * size * 0.4, size * 0.14);
    }
    for (const w of this.world.wrecks) {
      const size = w.body.def.radius * w.body.def.drawScale * SHARE * (1.25 - (w.piece % 3) * 0.15);
      this.piece(w.id, 'wreckBig', w.body.def.color, w.body.id * 5 + w.piece, w.x, w.y, w.angle, size, w.age, w.life);
      if (dt > 0 && w.age < 1 && Math.random() < 0.65 - w.age * 0.4) this.burn(w.x, w.y, size * 0.22 * (1.2 - w.age));
    }
    for (let i = this.plates.length - 1; i >= 0; i--) {
      const p = this.plates[i]!;
      p.age += dt;
      if (p.age >= p.life) {
        this.plates.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      this.piece(-p.id, 'wreckSmall', p.color, p.piece, p.x, p.y, p.angle, p.size, p.age, p.life);
    }
    this.bodies.end();
    this.pieces.end();
    this.heat.end();
  }

  /** Torn metal: white-hot, then red, then dark, then gone. */
  private piece(id: number, sheet: 'wreckSmall' | 'wreckBig', color: number, index: number, x: number, y: number, angle: number, size: number, age: number, life: number): void {
    const cool = Math.min(1, age / 0.9);
    const fade = Math.min(1, (life - age) / 0.5);
    const metal = mix(0xffffff, color, DYE);
    this.pieces.get(id, TEX[sheet]).img.setFrame(index % SHEETS[sheet].frames).setPosition(x, y).setRotation(angle + UP).setDisplaySize(size, size)
      .setTint(cool < 0.5 ? mix(0xfff0d8, metal, cool * 2) : mix(metal, mix(metal, 0x1a1614, 0.35), cool * 2 - 1)).setAlpha(fade);
    if (cool < 1) this.heat.get(id, TEX.glow).img.setPosition(x, y).setTint(mix(0xffb050, 0xc02a08, cool)).setDisplaySize(size * 1.3, size * 1.3).setAlpha(0.5 * (1 - cool));
  }

  private throwPlates(color: number, x: number, y: number, vx: number, vy: number, angle: number, size: number): void {
    const n = Math.min(4, MAX_PLATES - this.plates.length);
    for (let i = 0; i < n; i++) {
      const a = ((i + Math.random()) / n) * Math.PI * 2;
      const speed = 90 + Math.random() * 240;
      this.plates.push({
        id: this.nextId++, color, piece: Math.floor(Math.random() * SHEETS.wreckSmall.frames), size: size * SHARE * (0.85 + Math.random() * 0.4), x, y,
        vx: vx * 0.5 + Math.cos(a) * speed, vy: vy * 0.5 + Math.sin(a) * speed, angle, spin: (Math.random() - 0.5) * 12, age: 0, life: 0.7 + Math.random() * 0.6,
      });
    }
  }
}

function mix(a: number, b: number, k: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
