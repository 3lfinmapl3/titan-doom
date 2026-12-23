/**
 * Main menu over the animated hangar: Campaign, Endless, Store, How to Play,
 * Settings, Credits, Exit. Campaign and Endless go through Fleet (lineup).
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { music } from '../audio/Music';
import { GlitchTitle } from '../ui/GlitchTitle';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { MenuTutor } from '../tutorial/MenuTutor';
import { rankLine, StatsPanel } from '../ui/StatsPanel';
import { goTo, openDoors, restartOnResize, text, type MenuData } from '../ui/screen';

/** Set by the Android wrapper: closes the app. Absent in browsers (Exit is hidden there). */
interface HostBridge {
  exit(): void;
}
const host = (): HostBridge | undefined => (window as unknown as { TitanDoomHost?: HostBridge }).TitanDoomHost;

/** First arrival after the title reveal: the menu rises slowly out of black. */
const FADE_IN = 3000;
const SONG_SWELL_SECONDS = 4;

export class MenuScene extends Phaser.Scene {
  private backdrop!: HangarBackdrop;

  constructor() {
    super('menu');
  }

  create({ reveal, ...data }: MenuData & { reveal?: boolean }): void {
    const { width, height } = this.scale;
    const p = data.profile;
    this.backdrop = new HangarBackdrop(this);
    music.play('menu', reveal ? SONG_SWELL_SECONDS : undefined);

    const logo = new GlitchTitle(this, width * 0.07, height * 0.1, 96);
    new StatsPanel(this, {
      x: width - 460, width: 800, delay: reveal ? FADE_IN + 900 : 900,
      rank: () => p.skill.rank,
      lines: () => [
        rankLine(p.skill.rank),
        { label: 'LEVEL', value: `${p.level}${p.endlessBest > 0 ? `   ·   ENDLESS ${p.endlessBest}` : ''}` },
        { label: 'EXP', value: p.exp.toLocaleString('en-US') },
        { label: 'TECH', value: `◆ ${p.tech}` },
      ],
    });

    const x = width * 0.07 + 200;
    let y = height * 0.36;
    const gap = 86;
    const item = (label: string, onClick: () => void, accent = 0x38e8ff) => {
      new MetalButton(this, x, y, label, onClick, { width: 400, height: 72, fontSize: 28, accent });
      y += gap;
    };
    item('CAMPAIGN', () => goTo(this, 'fleet', { ...data, mode: 'campaign' }), 0xffc21a);
    item('ENDLESS', () => goTo(this, 'fleet', { ...data, mode: 'endless' }), 0xff5466);
    item('STORE', () => goTo(this, 'store', data), 0x3dffc5);
    item('HOW TO PLAY', () => goTo(this, 'info', { ...data, page: 'howto' }));
    item('SETTINGS', () => goTo(this, 'settings', data));
    item('CREDITS', () => goTo(this, 'info', { ...data, page: 'credits' }));
    if (host()) item('EXIT', () => host()?.exit(), 0x44556a);

    text(this, 40, height - 50, 'v0.10 TEST  ·  ELFINMAPLE ENTERTAINMENT', 18, COLORS.uiDim).setOrigin(0, 0.5);

    if (reveal) {
      this.input.enabled = false;
      const black = this.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setDepth(2000);
      this.tweens.add({
        targets: black, alpha: 0, duration: FADE_IN, ease: 'Sine.easeInOut',
        onComplete: () => {
          black.destroy();
          this.input.enabled = true;
          logo.powerOn(150);
          MenuTutor.attach(this, 'menu', data);
        },
      });
    } else {
      openDoors(this);
      logo.powerOn(650);
      MenuTutor.attach(this, 'menu', data);
    }
    restartOnResize(this, data);
  }

  override update(time: number, delta: number): void {
    this.backdrop.update(time, delta / 1000);
  }

  handleBack(): 'exit' | 'handled' {
    return 'exit';
  }
}
