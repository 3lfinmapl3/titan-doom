/**
 * The game's name on the main menu, wired like a worn neon sign: it stutters
 * on letter by letter, dips now and then, and when touched it glitches hard,
 * becomes the Alien Tech crystal for a moment, and stutters back to text.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { displayGlitch } from '../audio/sounds';
import { TEX } from '../render/textures';

const WORD = 'TITAN DOOM';
/** Room around each glyph for its glow, so the texture edge never cuts it. */
const PAD = 34;
const TICK = 45;
const TINTS = [0xffffff, 0xffffff, 0x38e8ff, 0x2fffa0, 0xff5a70];
const EMERALD = 0x2fffa0;
const GLITCH_MS = 650;
const CRYSTAL_MS = 1500;

type State = 'off' | 'waking' | 'idle' | 'glitch' | 'crystal';

interface Letter {
  parts: Phaser.GameObjects.Text[];
  x: number;
  /** While waking: ticks before this letter catches. */
  wake: number;
}

export class GlitchTitle {
  private readonly root: Phaser.GameObjects.Container;
  private readonly letters: Letter[] = [];
  private readonly crystal: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private state: State = 'off';
  private ticks = 0;
  /** Ticks until the next idle dip, and the letters (or all) it hits. */
  private dipIn = 60;
  private dipLeft = 0;
  private dipLetter = -1;

  constructor(scene: Phaser.Scene, x: number, y: number, size: number) {
    const style = { fontFamily: FONT, fontSize: `${size}px`, color: '#e8f4ff', padding: { x: PAD, y: PAD } };
    // Letters sit where they would in the whole word, spacing included.
    const ruler = scene.add.text(0, 0, '', style).setVisible(false);
    const widthOf = (s: string) => ruler.setText(s).width - PAD * 2;
    const glows: Phaser.GameObjects.Text[] = [];
    const faces: Phaser.GameObjects.Text[] = [];
    [...WORD].forEach((ch, i) => {
      if (ch === ' ') return;
      const lx = widthOf(WORD.slice(0, i + 1)) - widthOf(ch) - PAD;
      const glow = scene.add.text(lx, -PAD, ch, style).setShadow(0, 0, '#38e8ff', 26, true, true);
      const face = scene.add.text(lx, -PAD, ch, style);
      glows.push(glow);
      faces.push(face);
      this.letters.push({ parts: [glow, face], x: lx, wake: 0 });
    });
    const w = widthOf(WORD);
    const h = ruler.height - PAD * 2;
    ruler.destroy();
    this.halo = scene.add.image(w / 2, h / 2, TEX.glow).setTint(EMERALD).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(h * 3.4, h * 3.4).setVisible(false);
    this.crystal = scene.add.image(w / 2, h / 2, TEX.tech).setDisplaySize(h * 1.7, h * 1.7).setVisible(false);
    const zone = scene.add.zone(w / 2, h / 2, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.touch());
    this.root = scene.add.container(x, y, [...glows, ...faces, this.halo, this.crystal, zone]);
    this.showLetters(0);
    const timer = scene.time.addEvent({ delay: TICK, loop: true, callback: () => this.tick() });
    scene.events.once('shutdown', () => timer.remove());
  }

  /** Lights the sign up after `delay` ms. */
  powerOn(delay = 0): void {
    this.root.scene.time.delayedCall(delay, () => this.wake());
  }

  private wake(): void {
    this.enter('waking');
    for (const l of this.letters) l.wake = 2 + Math.floor(Math.random() * 16);
  }

  private touch(): void {
    if (this.state !== 'idle') return;
    this.enter('glitch');
    displayGlitch();
  }

  private enter(s: State): void {
    this.state = s;
    this.ticks = 0;
    const crystal = s === 'crystal';
    this.crystal.setVisible(crystal);
    this.halo.setVisible(crystal);
    if (crystal || s === 'waking') this.showLetters(0);
  }

  private tick(): void {
    const n = ++this.ticks;
    if (this.state === 'waking') {
      let lit = true;
      for (const l of this.letters) {
        const left = l.wake - n;
        // Each letter sputters for a few ticks before it holds.
        const a = left > 6 ? 0 : left > 0 ? (Math.random() < 0.45 ? 0.75 : 0.08) : 1;
        this.set(l, a);
        if (left > 0) lit = false;
      }
      if (lit) this.enter('idle');
    } else if (this.state === 'idle') {
      this.idle();
    } else if (this.state === 'glitch') {
      this.glitch(n * TICK > GLITCH_MS * 0.6);
      if (n * TICK >= GLITCH_MS) this.enter('crystal');
    } else if (this.state === 'crystal') {
      const t = n * TICK;
      const edge = t < 260 || t > CRYSTAL_MS - 260;
      const a = edge ? (Math.random() < 0.5 ? 1 : 0.15) : 0.92 + Math.random() * 0.08;
      this.crystal.setAlpha(a).setX(this.halo.x + (edge ? (Math.random() - 0.5) * 22 : 0));
      this.halo.setAlpha(a * 0.55);
      if (t >= CRYSTAL_MS) {
        displayGlitch();
        this.wake();
      }
    }
  }

  /** A quick, shallow dip every few seconds: sometimes the whole sign, sometimes one letter. */
  private idle(): void {
    if (this.dipLeft > 0) {
      this.dipLeft--;
      const a = this.dipLeft === 0 ? 1 : 0.45 + Math.random() * 0.5;
      this.letters.forEach((l, i) => this.set(l, this.dipLetter < 0 || this.dipLetter === i ? a : 1));
      return;
    }
    if (--this.dipIn > 0) return;
    this.dipIn = 45 + Math.floor(Math.random() * 70);
    this.dipLeft = 4 + Math.floor(Math.random() * 3);
    this.dipLetter = Math.random() < 0.4 ? -1 : Math.floor(Math.random() * this.letters.length);
  }

  private glitch(hard: boolean): void {
    const shove = hard ? 34 : 14;
    for (const l of this.letters) {
      const a = Math.random() < (hard ? 0.4 : 0.2) ? 0.05 : 0.5 + Math.random() * 0.5;
      this.set(l, a, (Math.random() - 0.5) * shove, (Math.random() - 0.5) * shove * 0.5, TINTS[Math.floor(Math.random() * TINTS.length)]);
    }
  }

  private showLetters(alpha: number): void {
    for (const l of this.letters) this.set(l, alpha);
  }

  private set(l: Letter, alpha: number, dx = 0, dy = 0, tint = 0xffffff): void {
    for (const p of l.parts) p.setAlpha(alpha).setPosition(l.x + dx, -PAD + dy).setTint(tint);
  }
}
