/**
 * The landing at the end of ACT I, laid over the mission: it takes over the
 * picture the mission shows and follows the mission's clock, so pausing and
 * the debrief work as they do in play.
 */
import Phaser from 'phaser';
import * as sfx from '../audio/sounds';
import { LandingPicture } from '../render/film/LandingPicture';
import { TEX } from '../render/textures';
import { TOUCHDOWN_AT, type Approach } from '../story/film/LandingFilm';
import type { Cue } from './reels';

export interface LandingData {
  start: Approach;
  tier: number;
  /** Seconds into the landing. */
  time: () => number;
}

const CUES: readonly Cue[] = [
  { at: 2.6, play: () => sfx.flyby() },
  { at: 6.5, play: () => sfx.flyby() },
  { at: 10.4, play: () => sfx.shipSurf() },
  { at: TOUCHDOWN_AT - 0.1, play: () => sfx.touchdown() },
];

export class LandingScene extends Phaser.Scene {
  private data_!: LandingData;
  private picture!: LandingPicture;
  private cue = 0;

  constructor() {
    super('landing');
  }

  create(data: LandingData): void {
    this.data_ = data;
    this.cue = 0;
    this.build();
    this.scale.on('resize', this.rebuild, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.rebuild, this));
  }

  override update(): void {
    const t = this.data_.time();
    while (this.cue < CUES.length && t >= CUES[this.cue]!.at) CUES[this.cue++]!.play();
    this.picture.show(t);
  }

  private build(): void {
    this.picture = new LandingPicture(this, this.data_.start, TEX.ship('falcon', this.data_.tier));
    this.picture.show(this.data_.time());
  }

  private rebuild(): void {
    this.picture.destroy();
    this.build();
  }
}
