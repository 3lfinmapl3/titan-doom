/**
 * Rank ceremonies, played behind the blast doors:
 *
 * - first rank or a new tier: full ceremony (light rays, medal slam, citation)
 * - a step within a tier: the same, shorter
 * - demotion: the medal cracks and dims under a red light, with a stern notice
 */
import Phaser from 'phaser';
import { medalSlam, defeatSting, fanfare } from '../audio/sounds';
import { COLORS } from '../config/display';
import { TEX } from '../render/textures';
import { rankInfo, type RankChange } from '../sim/director/rank';
import { makeMedal } from './Medal';
import { MetalButton } from './MetalButton';
import { Typewriter } from './retroText';
import { text } from './screen';

const CITATIONS: readonly string[] = [
  'You have shown you can hold a line. Welcome to the service, Cadet. The swarm knows your name now.',
  'Your conduct under fire meets the standard of a commissioned officer. Command is pleased to confirm it.',
  'You fly with judgement as well as nerve. Wingmen are safer beside you, and Command has taken note.',
  'You no longer just survive a battle; you shape it. The wing is yours to lead.',
  'Squadrons will plan around your flying from today. Few pilots reach this rank. Fewer keep it.',
  'Your record is now taught to recruits. Lead with the discipline that earned you this.',
  'The fleet moves on your word, Admiral. The colonies sleep tonight because of pilots like you.',
  'There is no higher honour. What the swarm sends to end worlds, you send back in pieces.',
];
const STEP_CITATION = 'Steady, disciplined flying over many engagements. Command recognises the improvement. Expect harder opposition.';
const DEMOTION = 'Your recent flying has fallen below the standard of your rank. You were warned, and it did not improve. Command expects better, pilot. Earn it back.';

export class RankCeremony {
  private readonly root: Phaser.GameObjects.Container;
  private readonly typer: Typewriter;

  constructor(private readonly scene: Phaser.Scene, depth: number, private readonly change: RankChange, private readonly pilot: string, private readonly onDone: () => void) {
    this.typer = new Typewriter(scene);
    const { width, height } = scene.scale;
    const down = change.kind === 'demoted';
    const bg = scene.add.rectangle(width / 2, height / 2, width * 1.1, height * 1.1, down ? 0x0b0304 : 0x04070f, 1).setInteractive();
    const glow = scene.add.image(width / 2, height * 0.38, TEX.glow).setTint(down ? 0x8a1a14 : 0xffb84a).setDisplaySize(height * 1.7, height * 1.7).setAlpha(0.22);
    this.root = scene.add.container(0, 0, [bg, glow]).setDepth(depth);
  }

  /** Starts the show (call once the doors are open). */
  play(): void {
    const { scene, change } = this;
    const { width, height } = scene.scale;
    const cx = width / 2;
    const cy = height * 0.345;
    const rank = rankInfo(change.to);
    const down = change.kind === 'demoted';
    const major = change.kind === 'first' || rankInfo(change.from).tier !== rank.tier;
    const pace = major ? 1 : 0.6;
    const size = height * (major ? 0.52 : 0.44);

    if (!down) this.rays(cx, cy, size, major);
    // A demotion shows the medal being lost breaking up first.
    const medal = makeMedal(scene, down ? change.from : change.to, size).setPosition(cx, cy).setAlpha(0);
    this.root.add(medal);
    const land = () => {
      medalSlam();
      scene.cameras.main.shake(major ? 260 : 140, down ? 0.004 : 0.008);
      this.shock(cx, cy, size, down ? 0xff3a2a : 0xffe09a);
    };

    if (down) {
      defeatSting();
      scene.tweens.add({ targets: medal, alpha: 1, duration: 500 });
      scene.time.delayedCall(1000, () => {
        if (!medal.active) return;
        land();
        const broken = makeMedal(scene, change.from, size, { broken: true }).setPosition(cx, cy);
        this.root.add(broken);
        medal.destroy();
        scene.tweens.add({ targets: broken, angle: 7, y: cy + 14, duration: 900, ease: 'Bounce.easeOut' });
        scene.tweens.add({ targets: broken, alpha: 0.75, duration: 900 });
        this.words(rank.label, down, major);
      });
      return;
    }
    fanfare();
    medal.setScale(3.2);
    scene.tweens.add({ targets: medal, alpha: 1, duration: 420 * pace, delay: 500 * pace });
    scene.tweens.add({
      targets: medal, scale: 1, duration: 620 * pace, delay: 500 * pace, ease: 'Cubic.easeIn',
      onComplete: () => {
        if (!medal.active) return;
        land();
        this.words(rank.label, down, major);
      },
    });
  }

  destroy(): void {
    this.typer.stop();
    this.scene.tweens.killTweensOf(this.root.list);
    this.root.destroy();
  }

  private words(label: string, down: boolean, major: boolean): void {
    const { scene } = this;
    const { width, height } = scene.scale;
    const verb = down ? 'DEMOTED TO' : 'PROMOTED TO';
    const head = text(scene, width / 2, height * 0.685, `${verb} ${label.toUpperCase()}`, major && !down ? 62 : 52, down ? '#ff5a4a' : '#ffd76a').setOrigin(0.5).setAlpha(0);
    head.setShadow(0, 0, down ? '#ff2010' : '#ffae2a', 18, true, true);
    const tier = rankInfo(this.change.to).tier;
    const message = down ? DEMOTION : major ? CITATIONS[tier]! : STEP_CITATION;
    const lead = down ? 'NOTICE OF DEMOTION' : `CONGRATULATIONS, ${this.pilot}`;
    const kicker = text(scene, width / 2, height * 0.632, lead, 24, down ? '#c98a84' : COLORS.uiText).setOrigin(0.5).setAlpha(0);
    const wrap = Math.min(1200, width * 0.7);
    const body = text(scene, width / 2, height * 0.74, '', 25, down ? '#d8b4b0' : COLORS.uiText).setOrigin(0.5, 0).setAlign('center').setWordWrapWidth(wrap).setLineSpacing(8);
    this.root.add([head, kicker, body]);
    scene.tweens.add({ targets: [kicker, head], alpha: 1, duration: 450 });
    this.typer.type([{ label: body, text: message }], 75);
    scene.time.delayedCall(major ? 1500 : 800, () => {
      if (!this.root.active) return;
      this.root.add(new MetalButton(scene, width / 2, height * 0.925, down ? 'UNDERSTOOD' : 'CONTINUE', () => this.finish(), { width: 380, height: 76, accent: down ? 0xff5466 : 0xffc21a }));
    });
  }

  private finished = false;
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.onDone();
  }

  /** Slowly turning light behind the medal. */
  private rays(cx: number, cy: number, size: number, major: boolean): void {
    const g = this.scene.add.graphics({ x: cx, y: cy }).setAlpha(0);
    const n = major ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const spread = 0.09;
      for (const [len, alpha] of [[size * 1.15, 0.05], [size * 0.85, 0.06]] as const) {
        g.fillStyle(0xffd27a, alpha).fillTriangle(0, 0, Math.cos(a - spread) * len, Math.sin(a - spread) * len, Math.cos(a + spread) * len, Math.sin(a + spread) * len);
      }
    }
    this.root.add(g);
    this.scene.tweens.add({ targets: g, alpha: 1, duration: 900, delay: 700 });
    this.scene.tweens.add({ targets: g, angle: 360, duration: 60_000, repeat: -1 });
  }

  /** Flash and expanding ring as the medal lands. */
  private shock(cx: number, cy: number, size: number, color: number): void {
    const { scene } = this;
    const { width, height } = scene.scale;
    const ring = scene.add.image(cx, cy, TEX.ring).setTint(color).setDisplaySize(size * 0.6, size * 0.6).setBlendMode(Phaser.BlendModes.ADD);
    const flash = scene.add.rectangle(width / 2, height / 2, width * 1.1, height * 1.1, color, 0.4);
    this.root.add([ring, flash]);
    scene.tweens.add({ targets: ring, displayWidth: size * 2.6, displayHeight: size * 2.6, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    scene.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
  }
}
