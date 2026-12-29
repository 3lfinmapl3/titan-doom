/**
 * What moves inside the hangar's paintings: ships and shooting stars outside
 * the window, and the sparks where Barrow is at work. Everything is placed as
 * shares of the painting, so it stays put as the picture moves.
 */
import Phaser from 'phaser';
import { SHIP_ORDER } from '../config/ships';
import { TEX } from '../render/textures';
import type { Place } from '../story/HangarVisit';

/** The open sky in the window's painting, right of the station's ring. */
const SKY = { left: 0.44, right: 0.88, top: 0.24, bottom: 0.68 } as const;
const SHIPS = 3;
/** Seconds between two ships, and between two shooting stars. */
const SHIP_EVERY = [1.2, 3.4] as const;
const STAR_EVERY = [2.5, 6] as const;
const STAR_SECONDS = 0.75;
/** Where the painted sparks are. */
const WELD: Partial<Record<Place, { x: number; y: number }>> = { working: { x: 0.541, y: 0.447 }, drill: { x: 0.54, y: 0.311 } };
const SPARKS = 16;

interface Flyer {
  img: Phaser.GameObjects.Image;
  age: number;
  life: number;
  from: Pt;
  to: Pt;
  size: number;
}
interface Pt {
  x: number;
  y: number;
}
interface Spark {
  img: Phaser.GameObjects.Image;
  age: number;
  life: number;
  vx: number;
  vy: number;
}

const between = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);
const inSky = (): Pt => ({ x: between([SKY.left, SKY.right]), y: between([SKY.top, SKY.bottom]) });

export class HangarLife {
  readonly parts: Phaser.GameObjects.Image[] = [];
  private readonly ships: Flyer[] = [];
  private readonly star: Flyer;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly sparks: Spark[] = [];
  private nextShip = 0.6;
  private nextStar = 1.6;
  private clock = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    const add = (key: string, light = true): Phaser.GameObjects.Image => {
      const img = scene.add.image(0, 0, key).setDepth(depth).setVisible(false);
      this.parts.push(light ? img.setBlendMode(Phaser.BlendModes.ADD) : img);
      return img;
    };
    const flyer = (img: Phaser.GameObjects.Image): Flyer => ({ img, age: 1, life: 0, from: inSky(), to: inSky(), size: 0 });
    for (let i = 0; i < SHIPS; i++) this.ships.push(flyer(add(TEX.ship(SHIP_ORDER[0]!, 0), false)));
    this.star = flyer(add(TEX.streak).setOrigin(1, 0.5));
    this.glow = add(TEX.glow).setTint(0xffa040);
    for (let i = 0; i < SPARKS; i++) this.sparks.push({ img: add(TEX.streak).setTint(i % 3 ? 0xffa030 : 0xfff0c0), age: 1, life: 0, vx: 0, vy: 0 });
  }

  /** `place`: whose painting `picture` is; `working`: someone is at it. */
  update(dt: number, place: Place | null, picture: Phaser.GameObjects.Image | null, working: boolean): void {
    this.clock += dt;
    const at = (p: Pt): Pt => (picture ? { x: picture.x + (p.x - 0.5) * picture.displayWidth, y: picture.y + (p.y - 0.5) * picture.displayHeight } : p);
    const window_ = place === 'window' && picture ? picture.alpha : 0;
    this.drawShips(dt, window_, at);
    this.drawStar(dt, window_, at);
    const weld = place && picture && working ? WELD[place] : undefined;
    this.drawSparks(dt, weld ? at(weld) : null, picture?.alpha ?? 0);
  }

  /** They come past the window and fly off into the distance. */
  private drawShips(dt: number, alpha: number, at: (p: Pt) => Pt): void {
    if (alpha > 0 && (this.nextShip -= dt) <= 0) {
      const free = this.ships.find((s) => s.age >= s.life);
      if (free) {
        this.nextShip = between(SHIP_EVERY);
        const leftwards = Math.random() < 0.5;
        const from = { x: leftwards ? SKY.right : SKY.left, y: between([SKY.top + 0.1, SKY.bottom]) };
        const to = { x: between([0.55, 0.78]), y: between([SKY.top, 0.42]) };
        Object.assign(free, { age: 0, life: between([5, 8]), from, to, size: between([44, 74]) });
        free.img.setTexture(TEX.ship(SHIP_ORDER[Math.floor(Math.random() * SHIP_ORDER.length)]!, Math.floor(Math.random() * 4))).setTint(0x8f9ac4);
      }
    }
    for (const s of this.ships) {
      const k = (s.age += dt) / s.life;
      s.img.setVisible(alpha > 0 && k < 1);
      if (!s.img.visible) continue;
      // Further away means slower and smaller.
      const far = 1 - Math.pow(1 - k, 2);
      const [a, b] = [at(s.from), at(s.to)];
      const size = s.size * (1 - 0.88 * far);
      s.img.setPosition(a.x + (b.x - a.x) * far, a.y + (b.y - a.y) * far).setDisplaySize(size, size)
        .setRotation(Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2).setAlpha(alpha * Math.min(1, k * 6, (1 - k) * 5) * 0.9);
    }
  }

  private drawStar(dt: number, alpha: number, at: (p: Pt) => Pt): void {
    const { star } = this;
    if (alpha > 0 && (this.nextStar -= dt) <= 0) {
      this.nextStar = between(STAR_EVERY);
      const from = { x: between([SKY.left + 0.12, SKY.right]), y: between([SKY.top, 0.4]) };
      Object.assign(star, { age: 0, life: STAR_SECONDS, from, to: { x: from.x - between([0.08, 0.16]), y: from.y + between([0.08, 0.2]) } });
    }
    const k = (star.age += dt) / Math.max(0.01, star.life);
    star.img.setVisible(alpha > 0 && k < 1);
    if (!star.img.visible) return;
    const [a, b] = [at(star.from), at(star.to)];
    star.img.setPosition(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k).setRotation(Math.atan2(b.y - a.y, b.x - a.x))
      .setDisplaySize(170 * Math.sin(Math.PI * k) + 10, 5).setAlpha(alpha * Math.sin(Math.PI * k));
  }

  private drawSparks(dt: number, from: Pt | null, alpha: number): void {
    const flicker = 0.55 + 0.45 * Math.sin(this.clock * 43) * Math.sin(this.clock * 29);
    this.glow.setVisible(from !== null);
    if (from) this.glow.setPosition(from.x, from.y).setDisplaySize(430 + 160 * flicker, 430 + 160 * flicker).setAlpha(alpha * (0.16 + 0.3 * flicker));
    for (const s of this.sparks) {
      s.age += dt;
      if (s.age >= s.life && from && Math.random() < dt * 5) {
        const a = Math.PI * (0.1 + Math.random() * 0.8);
        const v = 160 + Math.random() * 420;
        Object.assign(s, { age: 0, life: 0.4 + Math.random() * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 });
        s.img.setPosition(from.x, from.y);
      }
      s.img.setVisible(from !== null && s.age < s.life);
      if (!s.img.visible) continue;
      s.vy += 900 * dt;
      s.img.setPosition(s.img.x + s.vx * dt, s.img.y + s.vy * dt).setRotation(Math.atan2(s.vy, s.vx)).setDisplaySize(26, 4).setAlpha(alpha * (1 - s.age / s.life));
    }
  }
}
