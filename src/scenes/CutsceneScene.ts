/**
 * Plays the film before a mission, with its music and sounds: the opening (in
 * the look the player chose), or the flight out to mission 2. The painted ones
 * are single shots whose last picture is the mission's first one, so playing
 * begins without a cut.
 */
import Phaser from 'phaser';
import { music } from '../audio/Music';
import { COLORS } from '../config/display';
import { ACT_TITLE_SECONDS } from '../story/acts';
import { chapterTitle } from '../story/missions';
import { ActTitle } from '../ui/ActTitle';
import { goTo, text, type MenuData } from '../ui/screen';
import { escapeReel, launchReel, pixelReel, type Reel } from './reels';

/** `index`: the mission it leads to (story/missions.ts). */
export type CutsceneData = MenuData & { index?: number };

export class CutsceneScene extends Phaser.Scene {
  private data_!: CutsceneData;
  private reel!: Reel;
  private t = 0;
  private cue = 0;
  private over = false;
  /** Seconds the act's name is up before the film starts. */
  private lead = 0;

  constructor() {
    super('cutscene');
  }

  create(data: CutsceneData): void {
    const { story } = data.profile;
    const opening = !data.index;
    this.data_ = data;
    this.t = 0;
    this.cue = 0;
    this.over = false;
    this.lead = opening ? ACT_TITLE_SECONDS : 0;
    this.cameras.main.setBackgroundColor('#000000');
    this.input.enabled = true;
    this.build();
    if (opening) {
      music.play('void');
      // Over the darkness the film opens on, so the name melts into the scene.
      new ActTitle(this, chapterTitle(0), 20, () => undefined);
    }

    // Skippable once it has been seen.
    if (opening ? story.openingSeen : story.launchSeen) {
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
    const { store, profile, index = 0 } = this.data_;
    if (index === 0) profile.story.openingSeen = true;
    else profile.story.launchSeen = true;
    store.save(profile);
    this.scene.start('mission', { store, profile, index, entry: seamless ? 'seamless' : 'dark' });
  }

  private build(): void {
    if (this.data_.index) this.reel = launchReel(this);
    else this.reel = this.data_.profile.story.look === 'painted' ? escapeReel(this) : pixelReel(this);
  }

  private onResize(): void {
    this.reel.destroy();
    this.build();
  }
}
