/**
 * Main menu over the animated hangar: Story, Campaign, Endless, Store, How to Play,
 * Settings, Credits, Exit. Campaign and Endless go through Fleet (lineup). A
 * brand-new pilot sees only Story, Settings, Credits and Exit until the first
 * mission is done; that is also where they are asked for a name.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { music } from '../audio/Music';
import { host } from '../platform/host';
import { callsign, cleanName, defaultCallsign } from '../platform/pilot';
import { isNewcomer } from '../platform/profile';
import { GlitchTitle } from '../ui/GlitchTitle';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { MenuTutor } from '../tutorial/MenuTutor';
import { rankLine, StatsPanel } from '../ui/StatsPanel';
import { RenameOverlay } from '../ui/RenameOverlay';
import { goTo, openDoors, restartOnResize, text, type MenuData } from '../ui/screen';

/** First arrival after the title reveal: the menu rises slowly out of black. */
const FADE_IN = 3000;
const SONG_SWELL_SECONDS = 4;

export class MenuScene extends Phaser.Scene {
  private backdrop!: HangarBackdrop;
  private stats: StatsPanel | null = null;

  constructor() {
    super('menu');
  }

  create({ reveal, ...data }: MenuData & { reveal?: boolean }): void {
    const { width, height } = this.scale;
    const p = data.profile;
    this.backdrop = new HangarBackdrop(this);
    music.play('menu', reveal ? SONG_SWELL_SECONDS : undefined);

    const newcomer = isNewcomer(p);
    const start = () => {
      if (!newcomer) this.introduce(data, () => MenuTutor.attach(this, 'menu', data));
    };
    const logo = new GlitchTitle(this, width * 0.07, height * 0.1, 96);
    this.stats = newcomer ? null : new StatsPanel(this, {
      x: width - 460, width: 800, delay: reveal ? FADE_IN + 900 : 900,
      rank: () => p.skill.rank,
      lines: () => [
        { label: 'PILOT', value: callsign(p.pilot) },
        rankLine(p.skill.rank),
        { label: 'LEVEL', value: `${p.level}${p.endlessBest > 0 ? `   ·   ENDLESS ${p.endlessBest}` : ''}` },
        { label: 'EXP', value: p.exp.toLocaleString('en-US') },
        { label: 'TECH', value: `◆ ${p.tech}` },
      ],
    });

    const x = width * 0.07 + 200;
    let y = height * (newcomer ? 0.42 : 0.33);
    const gap = newcomer ? 100 : 82;
    const item = (label: string, onClick: () => void, accent = 0x38e8ff) => {
      new MetalButton(this, x, y, label, onClick, { width: 400, height: 70, fontSize: 28, accent });
      y += gap;
    };
    item('STORY', () => this.playStory(data), 0xffc21a);
    if (!newcomer) {
      item('CAMPAIGN', () => goTo(this, 'fleet', { ...data, mode: 'campaign' }), 0xff9a3c);
      item('ENDLESS', () => goTo(this, 'fleet', { ...data, mode: 'endless' }), 0xff5466);
      item('STORE', () => goTo(this, 'store', data), 0x3dffc5);
      item('HOW TO PLAY', () => goTo(this, 'info', { ...data, page: 'howto' }));
    }
    item('SETTINGS', () => goTo(this, 'settings', data));
    item('CREDITS', () => goTo(this, 'info', { ...data, page: 'credits' }));
    if (host()) item('EXIT', () => host()?.exit(), 0x44556a);

    if (newcomer) text(this, width - 40, height - 50, `PILOT ID  ${p.pilot.id}`, 18, COLORS.uiDim).setOrigin(1, 0.5);
    text(this, 40, height - 50, 'v0.14 TEST  ·  ELFINMAPLE ENTERTAINMENT', 18, COLORS.uiDim).setOrigin(0, 0.5);

    if (reveal) {
      this.input.enabled = false;
      const black = this.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setDepth(2000);
      this.tweens.add({
        targets: black, alpha: 0, duration: FADE_IN, ease: 'Sine.easeInOut',
        onComplete: () => {
          black.destroy();
          this.input.enabled = true;
          logo.powerOn(150);
          start();
        },
      });
    } else {
      openDoors(this);
      logo.powerOn(650);
      start();
    }
    restartOnResize(this, data);
  }

  override update(time: number, delta: number): void {
    this.backdrop.update(time, delta / 1000);
  }

  /** No blast doors here: the menu sinks into the dark the story opens on. */
  private playStory({ store, profile }: MenuData): void {
    this.input.enabled = false;
    music.play(null);
    this.cameras.main.fadeOut(1400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('cutscene', { store, profile }));
  }

  /** Asks a pilot from before the story for a name, once. SKIP gives them a callsign; Settings can change it later. */
  private introduce({ store, profile: { pilot }, profile }: MenuData, next: () => void): void {
    if (pilot.name !== null) {
      next();
      return;
    }
    this.time.delayedCall(700, () => {
      new RenameOverlay(this, '', (typed) => {
        pilot.name = cleanName(typed ?? '') ?? defaultCallsign(pilot);
        store.save(profile);
        this.stats?.refresh();
        next();
      }, { title: 'WHAT DO WE CALL YOU, PILOT?', cancel: 'SKIP' });
    });
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }
}
