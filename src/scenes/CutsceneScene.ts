/**
 * Plays the opening cutscene in the look the player chose, with its music and
 * sounds. It ends on a white flash that the mission scene picks up.
 */
import Phaser from 'phaser';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { COLORS } from '../config/display';
import { PaintedOpening } from '../render/PaintedOpening';
import { PixelTexture, pixelsFrom } from '../render/pixelTexture';
import { TEX } from '../render/textures';
import { BOOM_AT, CHASE_BLAST_AT, CHASE_SECONDS, FAILING, REVEAL_SECONDS, SCENE_HEIGHT, SHOT_EVERY } from '../story/OpeningFilm';
import { OpeningPainter } from '../story/OpeningPainter';
import { ACTS, actTitle } from '../story/acts';
import { ACT_TITLE_SECONDS, ActTitle } from '../ui/ActTitle';
import { goTo, text, type MenuData } from '../ui/screen';

const SKY_HEIGHT = 310;
const SKY_ASPECT = 2986 / 944;

/** Sounds by scene time. The chase starts at REVEAL_SECONDS. */
const CUES: readonly { at: number; play: () => void }[] = [
  // The unit failing: small bursts, quicker and quicker.
  ...[0, 0.5, 0.9, 1.2, 1.42].map((s, i) => ({ at: BOOM_AT - FAILING + 0.15 + s, play: () => sfx.explosion(40 + i * 25) })),
  {
    at: BOOM_AT,
    play: () => {
      music.play('escape');
      sfx.explosion(420);
      sfx.shipDestroyed();
    },
  },
  { at: BOOM_AT + 0.18, play: () => sfx.killCamWhoosh() },
  { at: BOOM_AT + 0.35, play: () => sfx.explosion(200) },
  // The pilot has her back: engines.
  { at: BOOM_AT + 2.5, play: () => sfx.shipSurf() },
  {
    at: REVEAL_SECONDS,
    play: () => {
      music.play('chase');
      sfx.shipZoom();
    },
  },
  ...Array.from({ length: Math.floor(CHASE_BLAST_AT / SHOT_EVERY) }, (_, i) => ({ at: REVEAL_SECONDS + (i + 1) * SHOT_EVERY, play: () => sfx.alienShot('laser') })),
  { at: REVEAL_SECONDS + CHASE_BLAST_AT, play: () => sfx.explosion(420) },
];

export class CutsceneScene extends Phaser.Scene {
  private data_!: MenuData;
  /** Draws the film at a time, in one look or the other. */
  private show!: (t: number) => void;
  private painted: PaintedOpening | null = null;
  private t = 0;
  private cue = 0;
  private over = false;
  /** Seconds the act's name is up before the film starts. */
  private lead = 0;

  constructor() {
    super('cutscene');
  }

  create(data: MenuData): void {
    this.data_ = data;
    this.t = 0;
    this.cue = 0;
    this.over = false;
    this.lead = ACT_TITLE_SECONDS;
    this.cameras.main.setBackgroundColor('#000000');
    this.input.enabled = true;
    this.build();
    music.play('void');
    // Over the letterbox and the darkness the film opens on, so the name melts into the scene.
    new ActTitle(this, actTitle(ACTS[0]!), 20, () => undefined);

    // Skippable once it has been seen.
    if (data.profile.story.openingSeen) {
      const { width, height } = this.scale;
      const skip = text(this, width - 60, height - 50, 'SKIP  »', 26, COLORS.uiDim).setOrigin(1, 0.5).setPadding(24).setDepth(10).setInteractive({ useHandCursor: true });
      skip.on('pointerup', () => this.finish());
    }
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
  }

  override update(_time: number, deltaMs: number): void {
    if (this.over) return;
    const dt = Math.min(0.1, deltaMs / 1000);
    if (this.lead > 0) {
      this.lead -= dt;
      this.show(0);
      return;
    }
    this.t += dt;
    while (this.cue < CUES.length && this.t >= CUES[this.cue]!.at) CUES[this.cue++]!.play();
    if (this.t >= REVEAL_SECONDS + CHASE_SECONDS) {
      this.finish();
      return;
    }
    this.show(this.t);
  }

  handleBack(): 'exit' | 'handled' {
    if (this.over) return 'handled';
    this.over = true;
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
    return 'handled';
  }

  private finish(): void {
    if (this.over) return;
    this.over = true;
    const { store, profile } = this.data_;
    profile.story.openingSeen = true;
    store.save(profile);
    this.scene.start('mission', { store, profile });
  }

  private build(): void {
    this.painted = null;
    if (this.data_.profile.story.look === 'painted') {
      const painted = (this.painted = new PaintedOpening(this));
      this.show = (t) => painted.show(t);
    } else this.buildPixels();
  }

  /** The picture covers the screen: 270 lines tall, as wide as the device needs. */
  private buildPixels(): void {
    const { width, height } = this.scale;
    const w = Math.ceil((SCENE_HEIGHT * width) / height);
    // Wider than the screen, so the scene can pan across it.
    const skyWidth = Math.max(w + 60, Math.round(SKY_HEIGHT * SKY_ASPECT));
    const painter = new OpeningPainter({
      sky: pixelsFrom(this, TEX.battleBg(0), { width: skyWidth, height: SKY_HEIGHT, levels: 24, dither: 0.45, brightness: 1.5, floor: 11 }),
      falcon: pixelsFrom(this, TEX.ship('falcon'), { width: 64, height: 64, levels: 7, dither: 0.8, brightness: 1.3 }),
    }, w);
    const screen = new PixelTexture(this, 'story-scene', w, SCENE_HEIGHT);
    this.add.image(0, 0, screen.key).setOrigin(0).setDisplaySize(width, height).setName('picture').setDepth(-1);
    this.show = (t) => screen.show(t < REVEAL_SECONDS ? painter.reveal(t) : painter.chase(t - REVEAL_SECONDS));
  }

  private onResize(): void {
    this.children.getByName('picture')?.destroy();
    this.painted?.destroy();
    this.build();
  }
}
