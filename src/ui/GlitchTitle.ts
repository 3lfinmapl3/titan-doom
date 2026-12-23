/**
 * The game's name on the main menu and the credits, wired like a worn neon
 * sign: it stutters on letter by letter and dips now and then. When touched
 * the flicker builds up, the word tears over into the Alien Tech crystal, and
 * after a moment the same thing happens in reverse. It never changes colour.
 */
import Phaser from 'phaser';
import { FONT } from '../config/display';
import { displayGlitch } from '../audio/sounds';
import { GlitchMorph, wordTexture } from './GlitchMorph';

const WORD = 'TITAN DOOM';
/** Room around each glyph for its glow, so the texture edge never cuts it. */
const PAD = 34;
const TICK = 45;
/** Ticks the flicker takes to build up before the change, and to settle after it. */
const BUILD_TICKS = 12;
const MORPH_MS = 750;
const CRYSTAL_MS = 1000;

type State = 'off' | 'waking' | 'idle' | 'building' | 'away' | 'settling';

interface Letter {
  parts: Phaser.GameObjects.Text[];
  x: number;
  /** While waking: ticks before this letter catches. */
  wake: number;
}

export class GlitchTitle {
  private readonly root: Phaser.GameObjects.Container;
  private readonly letters: Letter[] = [];
  private readonly morph: GlitchMorph;
  private state: State = 'off';
  private ticks = 0;
  /** Ticks until the next idle dip, and the letters (or all) it hits. */
  private dipIn = 60;
  private dipLeft = 0;
  private dipLetter = -1;

  /** (x, y) is the top left corner of the word, or its top centre. */
  constructor(private readonly scene: Phaser.Scene, x: number, y: number, size: number, centred = false) {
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
    const word = wordTexture(scene, `title-word-${size}`, w + PAD * 2, h + PAD * 2, (ctx) => {
      for (const t of [...glows, ...faces]) ctx.drawImage(t.canvas, t.x + PAD, 0);
    });
    this.morph = new GlitchMorph(scene, word, h * 1.7);
    this.morph.root.setPosition(w / 2, h / 2);
    const zone = scene.add.zone(w / 2, h / 2, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.touch());
    this.root = scene.add.container(centred ? x - w / 2 : x, y, [...glows, ...faces, this.morph.root, zone]);
    this.showLetters(0);
    const timer = scene.time.addEvent({ delay: TICK, loop: true, callback: () => this.tick() });
    scene.events.once('shutdown', () => timer.remove());
  }

  /** Lights the sign up after `delay` ms. */
  powerOn(delay = 0): void {
    this.scene.time.delayedCall(delay, () => this.wake());
  }

  private wake(): void {
    this.enter('waking');
    for (const l of this.letters) l.wake = 2 + Math.floor(Math.random() * 16);
  }

  private touch(): void {
    if (this.state !== 'idle') return;
    this.enter('building');
    displayGlitch();
  }

  /** Word to crystal, a moment of crystal, and the same way back. */
  private changeOver(): void {
    this.enter('away');
    this.showLetters(0);
    this.morph.play('crystal', MORPH_MS, () => {
      this.scene.time.delayedCall(CRYSTAL_MS, () => {
        displayGlitch();
        this.morph.play('word', MORPH_MS, () => {
          this.morph.root.setVisible(false);
          this.enter('settling');
          this.flicker(1);
        });
      });
    });
  }

  private enter(s: State): void {
    this.state = s;
    this.ticks = 0;
    if (s === 'waking') this.showLetters(0);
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
    } else if (this.state === 'building') {
      this.flicker(n / BUILD_TICKS);
      if (n >= BUILD_TICKS) this.changeOver();
    } else if (this.state === 'settling') {
      this.flicker(1 - n / BUILD_TICKS);
      if (n >= BUILD_TICKS) {
        this.showLetters(1);
        this.enter('idle');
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

  /** Letters drop out and shake; `k` 0..1 is how badly. */
  private flicker(k: number): void {
    for (const l of this.letters) {
      const a = Math.random() < 0.45 * k ? 0.1 : 1 - Math.random() * 0.5 * k;
      this.set(l, a, (Math.random() - 0.5) * 22 * k, (Math.random() - 0.5) * 8 * k);
    }
  }

  private showLetters(alpha: number): void {
    for (const l of this.letters) this.set(l, alpha);
  }

  private set(l: Letter, alpha: number, dx = 0, dy = 0): void {
    for (const p of l.parts) p.setAlpha(alpha).setPosition(l.x + dx, -PAD + dy);
  }
}
