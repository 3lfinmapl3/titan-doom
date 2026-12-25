/**
 * Plays the opening's pixel scenes: OpeningPainter draws each frame at 270
 * lines, and this scene shows it scaled up with hard pixels and adds sound.
 * It ends on a white flash that the mission scene picks up.
 */
import Phaser from 'phaser';
import { drone } from '../audio/Drone';
import { music } from '../audio/Music';
import * as sfx from '../audio/sounds';
import { COLORS } from '../config/display';
import { PixelTexture, pixelsFrom } from '../render/pixelTexture';
import { TEX } from '../render/textures';
import { BOOM_AT, CHASE_BLAST_AT, CHASE_SECONDS, OpeningPainter, REVEAL_SECONDS, SCENE_HEIGHT } from '../story/OpeningPainter';
import { goTo, text, type MenuData } from '../ui/screen';

const SKY_HEIGHT = 310;
const SKY_ASPECT = 2986 / 944;

/** Sounds by scene time. The chase starts at REVEAL_SECONDS. */
const CUES: readonly { at: number; play: () => void }[] = [
  {
    at: BOOM_AT,
    play: () => {
      drone.stop(0.4);
      sfx.explosion(420);
      sfx.shipDestroyed();
    },
  },
  { at: BOOM_AT + 0.18, play: () => sfx.killCamWhoosh() },
  { at: BOOM_AT + 0.35, play: () => sfx.explosion(200) },
  { at: BOOM_AT + 1.6, play: () => sfx.shipSurf() },
  {
    at: REVEAL_SECONDS,
    play: () => {
      music.play('battle');
      sfx.shipZoom();
    },
  },
  ...Array.from({ length: 7 }, (_, i) => ({ at: REVEAL_SECONDS + 0.35 + i * 0.7, play: () => sfx.alienShot('laser') })),
  { at: REVEAL_SECONDS + CHASE_BLAST_AT, play: () => sfx.explosion(420) },
];

export class CutsceneScene extends Phaser.Scene {
  private data_!: MenuData;
  private painter!: OpeningPainter;
  private screen_!: PixelTexture;
  private t = 0;
  private cue = 0;
  private over = false;

  constructor() {
    super('cutscene');
  }

  create(data: MenuData): void {
    this.data_ = data;
    this.t = 0;
    this.cue = 0;
    this.over = false;
    this.cameras.main.setBackgroundColor('#000000');
    this.input.enabled = true;
    this.build();
    music.play(null);
    drone.start(4);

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
    this.t += Math.min(0.1, deltaMs / 1000);
    while (this.cue < CUES.length && this.t >= CUES[this.cue]!.at) CUES[this.cue++]!.play();
    const chase = this.t - REVEAL_SECONDS;
    if (chase >= CHASE_SECONDS) {
      this.finish();
      return;
    }
    this.screen_.show(chase < 0 ? this.painter.reveal(this.t) : this.painter.chase(chase));
  }

  handleBack(): 'exit' | 'handled' {
    if (this.over) return 'handled';
    this.over = true;
    drone.stop(0.5);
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

  /** The picture covers the screen: 270 lines tall, as wide as the device needs. */
  private build(): void {
    const { width, height } = this.scale;
    const w = Math.ceil((SCENE_HEIGHT * width) / height);
    // Wider than the screen, so the scene can pan across it.
    const skyWidth = Math.max(w + 60, Math.round(SKY_HEIGHT * SKY_ASPECT));
    this.painter = new OpeningPainter({
      sky: pixelsFrom(this, TEX.battleBg(0), { width: skyWidth, height: SKY_HEIGHT, levels: 24, dither: 0.45, brightness: 1.5, floor: 11 }),
      falcon: pixelsFrom(this, TEX.ship('falcon'), { width: 64, height: 64, levels: 7, dither: 0.8, brightness: 1.3 }),
    }, w);
    this.screen_ = new PixelTexture(this, 'story-scene', w, SCENE_HEIGHT);
    this.add.image(0, 0, this.screen_.key).setOrigin(0).setDisplaySize(width, height).setName('picture');
  }

  private onResize(): void {
    this.children.getByName('picture')?.destroy();
    this.build();
    this.children.sendToBack(this.children.getByName('picture')!);
  }
}
