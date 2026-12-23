/**
 * Runs the recruit tutorial on the menu screens.
 *
 * Each menu scene calls `MenuTutor.attach(scene, key, data)` at the end of
 * create(). If the current tutorial step belongs to that screen, the screen
 * dims, everything is blocked except the one button the Commander asks for
 * (outlined and pulsing), and pressing it both does its normal job and moves
 * the tutorial on. Steps without a target use the Commander's NEXT button.
 */
import Phaser from 'phaser';
import { MetalButton } from '../ui/MetalButton';
import { addressed } from '../platform/pilot';
import type { MenuData } from '../ui/screen';
import { CommanderPanel } from './CommanderPanel';
import { DONE, nextStep, stepById, type TutorScene } from './steps';

const DEPTH = 900;

export class MenuTutor {
  private panel: CommanderPanel | null = null;
  private blockers: Phaser.GameObjects.GameObject[] = [];
  private target: MetalButton | null = null;

  private constructor(private readonly scene: Phaser.Scene, private readonly key: TutorScene, private readonly data: MenuData) {
    scene.events.once('shutdown', () => this.clear());
  }

  /** Starts the tutorial on this screen if the current step is here. */
  static attach(scene: Phaser.Scene, key: TutorScene, data: MenuData): void {
    const t = data.profile.tutorial.step;
    if (t === DONE || stepById(t)?.scene !== key) return;
    const tutor = new MenuTutor(scene, key, data);
    // Listen for the target right away, in case it's pressed before the Commander appears.
    tutor.arm();
    // Let the blast doors open first.
    scene.time.delayedCall(750, () => tutor.show());
  }

  private get step() {
    return stepById(this.data.profile.tutorial.step);
  }

  /** Finds this step's button and advances the tutorial when it is pressed. */
  private arm(): MetalButton | null {
    if (this.target) return this.target;
    const step = this.step;
    const target = step?.target && step.scene === this.key ? this.findButton(step.target) : null;
    if (target) {
      this.target = target;
      target.once(MetalButton.PRESSED, () => this.advance());
    }
    return target;
  }

  private show(): void {
    this.clear();
    if (this.data.profile.tutorial.step === DONE) return;
    const step = this.step;
    if (!step || step.scene !== this.key) return;
    const { width, height } = this.scene.scale;
    const target = this.arm();
    const text = addressed(step.target && !target && step.fallback ? step.fallback : step.text, this.data.profile.pilot);
    const needsNext = !target;

    // Dim and block everything except the target.
    const hole = target ? target.screenRect() : null;
    if (hole) Phaser.Geom.Rectangle.Inflate(hole, 10, 10);
    this.block(width, height, hole);
    if (target && hole) {
      const ring = this.scene.add.graphics().setDepth(DEPTH + 1);
      ring.lineStyle(5, 0xffc21a, 1).strokeRoundedRect(hole.x, hole.y, hole.width, hole.height, 12);
      this.scene.tweens.add({ targets: ring, alpha: { from: 1, to: 0.35 }, duration: 600, yoyo: true, repeat: -1 });
      this.blockers.push(ring);
    }

    // Commander sits away from the target.
    const low = !hole || hole.centerY < height * 0.55;
    const pw = Math.min(1320, width - 80);
    this.panel = new CommanderPanel(this.scene, text, {
      x: width / 2, y: low ? height - 175 : 235, width: pw, portrait: 340, depth: DEPTH + 2,
      onNext: needsNext ? () => this.advance() : undefined,
      onSkip: () => this.skip(),
    });
  }

  /** Turns the whole tutorial off (it can be replayed from Settings). */
  private skip(): void {
    const p = this.data.profile;
    p.tutorial = { step: DONE, squadLesson: true };
    this.data.store.save(p);
    this.target?.off(MetalButton.PRESSED);
    this.target = null;
    this.clear();
  }

  private advance(): void {
    const p = this.data.profile;
    p.tutorial.step = nextStep(p.tutorial.step);
    this.data.store.save(p);
    this.target = null;
    this.clear();
    // Same screen? Show the next line once any rebuild from the button press has happened.
    this.scene.time.delayedCall(60, () => {
      if (this.scene.scene.isActive() && this.step?.scene === this.key) {
        this.arm();
        this.show();
      }
    });
  }

  /** Four dark, input-eating rectangles around the hole (or one over everything). */
  private block(width: number, height: number, hole: Phaser.Geom.Rectangle | null): void {
    const rect = (x: number, y: number, w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      this.blockers.push(this.scene.add.rectangle(x, y, w, h, 0x000000, 0.55).setOrigin(0).setDepth(DEPTH).setInteractive());
    };
    if (!hole) {
      rect(0, 0, width, height);
      return;
    }
    rect(0, 0, width, hole.y);
    rect(0, hole.bottom, width, height - hole.bottom);
    rect(0, hole.y, hole.x, hole.height);
    rect(hole.right, hole.y, width - hole.right, hole.height);
  }

  private findButton(caption: string): MetalButton | null {
    const found: MetalButton[] = [];
    const walk = (o: Phaser.GameObjects.GameObject) => {
      if (o instanceof MetalButton && o.caption === caption && o.active && o.visible) found.push(o);
      if (o instanceof Phaser.GameObjects.Container) o.list.forEach(walk);
    };
    this.scene.children.list.forEach(walk);
    return found[found.length - 1] ?? null;
  }

  private clear(): void {
    this.panel?.destroy();
    this.panel = null;
    this.blockers.forEach((b) => b.destroy());
    this.blockers = [];
  }
}
