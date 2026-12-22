/**
 * Text screens: How to Play (a few pages) and Credits.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { music } from '../audio/Music';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { goTo, openDoors, panel, restartOnResize, text, title, type MenuData } from '../ui/screen';

export interface InfoData extends MenuData {
  page: 'howto' | 'credits';
}

const HOW_TO: [string, string][] = [
  ['FLY AND FIGHT', [
    'Left thumb: the joystick flies your ship. Guns aim themselves at the nearest threat.',
    'Right thumb: hold FIRE to shoot. Keep holding until the ring fills, then let go for your heavy shot.',
    'Every ship has its own heavy shot and signature: burn, EMP, shield breaking and more.',
    'Stay inside comms range. Leave it for 10 seconds and the ship is lost for good.',
  ].join('\n\n')],
  ['YOUR SQUAD', [
    'Kills fill the Command meter around the CMD button. A call costs 30.',
    'Tap CMD and pick a ship to call it in. SEND BACK returns all companions; they burn away at full thrust.',
    'At 15% hull one companion answers a mayday on its own; at 5% everyone does (depends on difficulty).',
    'You get 3 free revives per level, then 1 Alien Tech each, or take over a companion.',
  ].join('\n\n')],
  ['FLEET AND STORE', [
    'Buy ships in the Store with EXP. Your first Falcon is free.',
    'In Fleet pick a lead ship and up to 4 wingmen, upgrade ships (EXP + Alien Tech), repair wrecks and rename them.',
    'Pack up to 3 power-ups per level and fire them from the buttons above FIRE.',
    'Berserk Rounds (Specials) can turn an alien against its own kind.',
  ].join('\n\n')],
  ['ALIENS AND BOSSES', [
    'Juggernauts carry a frontal shield that cracks as they take damage. Near death they arm: keep your distance.',
    'Medics heal everything near them. Burn them (Viper) or EMP them (Tempest).',
    'Bosses: Stinger Mothership, Mother Medic, Hive Queen, Juggernaut Alpha, Leviathan and the TITAN.',
    'The Leviathan\'s head is armoured until you cut its body down.',
  ].join('\n\n')],
];

const CREDITS = [
  'TITAN DOOM',
  'An Elfinmaple Entertainment game',
  '',
  'GAME DESIGN AND ART DIRECTION  ·  Elfinmaple Entertainment',
  'SHIP, ALIEN, BOSS, HANGAR AND DOOR ART  ·  Elfinmaple Entertainment',
  'SOUND AND MUSIC  ·  Synthesised live by the game engine',
  '',
  'FONT  ·  Audiowide by Astigmatic (SIL Open Font License 1.1)',
  'ENGINE  ·  Phaser (MIT License)',
  '',
  'Thanks for playing, pilot.',
].join('\n');

export class InfoScene extends Phaser.Scene {
  private data_!: InfoData;
  private backdrop!: HangarBackdrop;
  private page = 0;
  private body: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('info');
  }

  create(data: InfoData): void {
    this.data_ = data;
    this.page = 0;
    this.body = null;
    this.backdrop = new HangarBackdrop(this, true);
    music.play('menu');
    title(this, data.page === 'howto' ? 'HOW TO PLAY' : 'CREDITS');
    new MetalButton(this, 150, 60, 'BACK', () => this.back(), { width: 220, height: 64, fontSize: 24, accent: 0x44556a });
    const { width, height } = this.scale;
    panel(this, width / 2 - 720, 160, 1440, 760);
    if (data.page === 'credits') {
      text(this, width / 2, 540, CREDITS, 28).setOrigin(0.5).setAlign('center').setLineSpacing(10);
    } else {
      new MetalButton(this, width / 2 - 200, height - 90, '< PREV', () => this.show(this.page - 1), { width: 300, height: 70, fontSize: 24 });
      new MetalButton(this, width / 2 + 200, height - 90, 'NEXT >', () => this.show(this.page + 1), { width: 300, height: 70, fontSize: 24 });
      this.show(0);
    }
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
    goTo(this, 'menu', { store: this.data_.store, profile: this.data_.profile });
  }

  private show(page: number): void {
    this.page = (page + HOW_TO.length) % HOW_TO.length;
    this.body?.destroy();
    const { width } = this.scale;
    const [head, body] = HOW_TO[this.page]!;
    this.body = this.add.container(0, 0, [
      text(this, width / 2, 220, `${head}   ${this.page + 1}/${HOW_TO.length}`, 36, COLORS.comm).setOrigin(0.5),
      text(this, width / 2 - 640, 300, body, 28).setWordWrapWidth(1280).setLineSpacing(8),
    ]);
  }
}
