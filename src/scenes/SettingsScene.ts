/**
 * Settings: difficulty mode, emergency calls, game feel toggles, volumes, and
 * the pilot: name, service record and starting over.
 * The pause menu in battle offers the same toggles.
 */
import Phaser from 'phaser';
import { MODE_ORDER, MODES } from '../config/difficulty';
import { COLORS } from '../config/display';
import { audio } from '../audio/AudioEngine';
import { music } from '../audio/Music';
import { uiConfirm } from '../audio/sounds';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { MenuTutor } from '../tutorial/MenuTutor';
import { FIRST_STEP } from '../tutorial/steps';
import { MENU_SONG_LABEL, MENU_SONGS, SOUNDTRACKS } from '../config/music';
import { callsign, cleanName, flightTime } from '../platform/pilot';
import { defaultProfile } from '../platform/profile';
import { rankInfo } from '../sim/director/rank';
import { RenameOverlay } from '../ui/RenameOverlay';
import { showReset } from '../ui/ResetPanel';
import { goTo, openDoors, panel, restartOnResize, text, title, type MenuData } from '../ui/screen';

export class SettingsScene extends Phaser.Scene {
  private data_!: MenuData;
  private backdrop!: HangarBackdrop;
  private ui: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('settings');
  }

  create(data: MenuData): void {
    this.data_ = data;
    this.ui = null;
    this.backdrop = new HangarBackdrop(this, true);
    music.play('menu');
    title(this, 'SETTINGS');
    new MetalButton(this, 150, 60, 'BACK', () => this.back(), { width: 220, height: 64, fontSize: 24, accent: 0x44556a });
    this.build();
    MenuTutor.attach(this, 'settings', data);
    openDoors(this);
    restartOnResize(this, data);
  }

  override update(time: number, delta: number): void {
    this.backdrop.update(time, delta / 1000);
  }

  handleBack(): 'exit' | 'handled' {
    this.back();
    return 'handled';
  }

  private back(): void {
    goTo(this, 'menu', this.data_);
  }

  private build(): void {
    this.ui?.destroy();
    const { width } = this.scale;
    const s = this.data_.profile.settings;
    const mode = MODES[s.mode];
    const onOff = (v: boolean) => (v ? 'ON' : 'OFF');
    const change = (fn: () => void) => () => {
      fn();
      audio.setVolumes(s.sfxVolume, s.musicVolume);
      this.data_.store.save(this.data_.profile);
      uiConfirm();
      this.build();
    };
    const items: Phaser.GameObjects.GameObject[] = [panel(this, width / 2 - 890, 170, 1780, 800)];
    const left = width / 2 - 590;
    const right = width / 2;
    const pilotX = width / 2 + 590;
    const btn = (x: number, y: number, label: string, fn: () => void, accent = 0x38e8ff) =>
      items.push(new MetalButton(this, x, y, label, fn, { width: 520, height: 76, fontSize: 22, accent }));

    items.push(text(this, left, 215, 'GAMEPLAY', 26, COLORS.comm).setOrigin(0.5));
    btn(left, 300, `DIFFICULTY: ${mode.name.toUpperCase()}`, change(() => {
      s.mode = MODE_ORDER[(MODE_ORDER.indexOf(s.mode) + 1) % MODE_ORDER.length]!;
    }), 0xffc21a);
    const em = mode.emergency === 'never' ? 'NEVER' : mode.emergencyToggle ? onOff(s.emergencyCalls) : 'ALWAYS';
    btn(left, 395, `EMERGENCY CALLS: ${em}`, change(() => {
      if (mode.emergencyToggle) s.emergencyCalls = !s.emergencyCalls;
    }));
    btn(left, 490, `KILL CAM: ${onOff(s.killCam)}`, change(() => (s.killCam = !s.killCam)));
    btn(left, 585, `HIT-STOP: ${onOff(s.hitStop)}`, change(() => (s.hitStop = !s.hitStop)));
    btn(left, 680, `SCREEN SHAKE: ${onOff(s.screenShake)}`, change(() => (s.screenShake = !s.screenShake)));
    btn(left, 775, `BATTLE VIEW: ${s.closeView ? 'CLOSE' : 'NORMAL'}`, change(() => (s.closeView = !s.closeView)));
    items.push(text(this, left, 850, `${mode.name}: ${mode.blurb}`, 17, COLORS.uiDim).setOrigin(0.5, 0).setAlign('center').setWordWrapWidth(520));

    items.push(text(this, right, 215, 'AUDIO', 26, COLORS.comm).setOrigin(0.5));
    const volume = (y: number, label: string, get: () => number, set: (v: number) => void) => {
      items.push(text(this, right, y - 50, `${label}  ${get() * 10}%`, 22).setOrigin(0.5));
      items.push(new MetalButton(this, right - 200, y, '−', change(() => set(Math.max(0, get() - 1))), { width: 110, height: 70, fontSize: 36 }));
      const bar = this.add.graphics();
      bar.fillStyle(0x000000, 0.6).fillRoundedRect(right - 130, y - 10, 260, 20, 8);
      bar.fillStyle(0x38e8ff, 0.9).fillRoundedRect(right - 130, y - 10, 26 * get(), 20, 8);
      items.push(bar);
      items.push(new MetalButton(this, right + 200, y, '+', change(() => set(Math.min(10, get() + 1))), { width: 110, height: 70, fontSize: 36 }));
    };
    volume(310, 'EFFECTS', () => s.sfxVolume, (v) => (s.sfxVolume = v));
    volume(435, 'MUSIC', () => s.musicVolume, (v) => (s.musicVolume = v));
    items.push(new MetalButton(this, pilotX, 795, 'REPLAY TUTORIAL', () => {
      const p = this.data_.profile;
      p.tutorial = { step: FIRST_STEP, squadLesson: false };
      this.data_.store.save(p);
      goTo(this, 'menu', this.data_);
    }, { width: 520, height: 70, fontSize: 22 }));
    const recordings = s.soundtrack === 'recordings';
    btn(right, 545, `SOUNDTRACK: ${recordings ? 'RECORDINGS' : 'ORIGINAL SCORE'}`, change(() => {
      s.soundtrack = SOUNDTRACKS[(SOUNDTRACKS.indexOf(s.soundtrack) + 1) % SOUNDTRACKS.length]!;
      music.setSoundtrack(s.soundtrack);
    }), 0xffc21a);
    if (recordings) btn(right, 635, `MENU MUSIC: ${MENU_SONG_LABEL[s.menuSong]}`, change(() => {
      s.menuSong = MENU_SONGS[(MENU_SONGS.indexOf(s.menuSong) + 1) % MENU_SONGS.length]!;
      music.setMenuSong(s.menuSong);
    }));
    else items.push(text(this, right, 602, 'Written for this game. The story always uses it.', 17, COLORS.uiDim).setOrigin(0.5, 0).setAlign('center').setWordWrapWidth(520));
    const { story } = this.data_.profile;
    btn(right, 725, `STORY SCENES: ${story.look === 'pixel' ? 'PIXEL' : 'PAINTED'}`, change(() => {
      story.look = story.look === 'pixel' ? 'painted' : 'pixel';
    }), 0xffc21a);
    items.push(text(this, right, 782, 'Replay them from STORY in the menu.', 17, COLORS.uiDim).setOrigin(0.5, 0));
    this.buildPilot(pilotX, items);
    this.ui = this.add.container(0, 0, items);
  }

  /** Name, ID, lifetime totals, and the way to start over. */
  private buildPilot(x: number, items: Phaser.GameObjects.GameObject[]): void {
    const { profile: p, store } = this.data_;
    const r = p.record;
    const name = callsign(p.pilot);
    items.push(text(this, x, 215, 'PILOT', 26, COLORS.comm).setOrigin(0.5));
    items.push(text(this, x, 272, name, 40, '#7dffb0').setOrigin(0.5));
    items.push(text(this, x, 312, `ID  ${p.pilot.id}`, 17, COLORS.uiDim).setOrigin(0.5));
    const lines: [string, string][] = [
      ['RANK', rankInfo(p.skill.rank.index).label.toUpperCase()],
      ['CAMPAIGN LEVEL', `${p.level}`],
      ['LEVELS CLEARED', r.cleared.toLocaleString('en-US')],
      ['ALIENS DESTROYED', r.kills.toLocaleString('en-US')],
      ['BEST CHAIN', `${r.bestChain}`],
      ['SHIPS LOST', r.shipsLost.toLocaleString('en-US')],
      ['FLIGHT TIME', flightTime(r.seconds)],
    ];
    lines.forEach(([label, value], i) => {
      const y = 366 + i * 36;
      items.push(text(this, x - 250, y, label, 20, COLORS.uiDim).setOrigin(0, 0.5), text(this, x + 250, y, value, 20).setOrigin(1, 0.5));
    });
    items.push(text(this, x, 634, 'Your progress saves by itself.', 17, COLORS.uiDim).setOrigin(0.5));
    items.push(new MetalButton(this, x, 712, 'CHANGE NAME', () => {
      new RenameOverlay(this, name, (typed) => {
        const next = typed === null ? null : cleanName(typed);
        if (!next) return;
        p.pilot.name = next;
        store.save(p);
        uiConfirm();
        this.build();
      }, { title: 'YOUR NAME, PILOT' });
    }, { width: 520, height: 70, fontSize: 22 }));
    items.push(new MetalButton(this, x, 878, 'RESET PROGRESS', () => showReset(this, name, () => this.startOver()), {
      width: 520, height: 70, fontSize: 22, accent: 0xd63a3a,
    }));
  }

  /** Erases every save and plays the opening again, as on the first start. */
  private startOver(): void {
    const { store } = this.data_;
    store.clear();
    const profile = defaultProfile();
    store.save(profile);
    audio.setVolumes(profile.settings.sfxVolume, profile.settings.musicVolume);
    music.setMenuSong(profile.settings.menuSong);
    music.setSoundtrack(profile.settings.soundtrack);
    music.play(null);
    this.input.enabled = false;
    this.cameras.main.fadeOut(900, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('reveal', { store, profile }));
  }
}
