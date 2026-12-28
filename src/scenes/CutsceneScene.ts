/**
 * Plays the opening cutscene in the look the player chose, with its music and
 * sounds. The painted one is a single shot whose last picture is the mission's
 * first one, so playing begins without a cut.
 */
import Phaser from 'phaser';
import { music } from '../audio/Music';
import { COLORS } from '../config/display';
import { ACT_TITLE_SECONDS, ACTS, actTitle } from '../story/acts';
import { ActTitle } from '../ui/ActTitle';
import { goTo, text, type MenuData } from '../ui/screen';
import { escapeReel, pixelReel, type Reel } from './reels';

export class CutsceneScene extends Phaser.Scene {
  private data_!: MenuData;
  private reel!: Reel;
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
    // Over the darkness the film opens on, so the name melts into the scene.
    new ActTitle(this, actTitle(ACTS[0]!), 20, () => undefined);

    // Skippable once it has been seen.
    if (data.profile.story.openingSeen) {
      const { width, height } = this.scale;
      const skip = text(this, width - 60, height - 50, 'SKIP  »', 26, COLORS.uiDim).setOrigin(1, 0.5).setPadding(24).setDepth(10).setInteractive({ useHandCursor: true });
      skip.on('pointerup', () => this.finish(false));
    }
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
  }

  override update(_time: number, deltaMs: number): void {
    if (this.over) return;
    const dt = Math.min(0.1, deltaMs / 1000);
    const { reel } = this;
    if (this.lead > 0) {
      this.lead -= dt;
      reel.show(0);
      return;
    }
    this.t += dt;
    while (this.cue < reel.cues.length && this.t >= reel.cues[this.cue]!.at) reel.cues[this.cue++]!.play();
    // The last picture stays up while the mission starts.
    reel.show(Math.min(this.t, reel.seconds));
    if (this.t >= reel.seconds) this.finish(reel.seamless);
  }

  handleBack(): 'exit' | 'handled' {
    if (this.over) return 'handled';
    this.over = true;
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
    return 'handled';
  }

  /** `seamless`: the picture on screen is the one the mission starts with. */
  private finish(seamless: boolean): void {
    if (this.over) return;
    this.over = true;
    const { store, profile } = this.data_;
    profile.story.openingSeen = true;
    store.save(profile);
    this.scene.start('mission', { store, profile, index: 0, entry: seamless ? 'seamless' : 'dark' });
  }

  private build(): void {
    this.reel = this.data_.profile.story.look === 'painted' ? escapeReel(this) : pixelReel(this);
  }

  private onResize(): void {
    this.reel.destroy();
    this.build();
  }
}
