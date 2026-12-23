/**
 * Text screens: How to Play (a few pages) and Credits.
 */
import Phaser from 'phaser';
import { COLORS } from '../config/display';
import { music } from '../audio/Music';
import { HangarBackdrop } from '../ui/HangarBackdrop';
import { MetalButton } from '../ui/MetalButton';
import { MenuTutor } from '../tutorial/MenuTutor';
import { goTo, openDoors, panel, restartOnResize, text, title, type MenuData } from '../ui/screen';

export interface InfoData extends MenuData {
  page: 'howto' | 'credits';
}

const HOW_TO: [string, string][] = [
  ['THE FIGHT', [
    'You fly one ship; the stick under your left thumb moves it. Ships carry momentum, so a hard turn at speed drifts before it bites. Better thrusters, one level per upgrade, tame the drift.',
    'Your guns aim themselves at the nearest threat. Hold FIRE and they keep shooting; what decides a fight is where you place the ship, not where you point it.',
    'Keep holding FIRE and a ring fills around the button. Release on a full ring for your heavy shot: each ship has its own, and each has a cooldown.',
    'The round buttons around FIRE (keys 1 to 4) are your specials. Any of them can break a swarm; all of them have a price. Save them for when you are surrounded.',
  ].join('\n\n')],
  ['THE SQUAD', [
    'The ships in your lineup wait on deck. Kills charge the Command meter around CMD; once it passes the marker, open CMD and call a wingman in. Each call drains the meter.',
    'Wingmen fight on their own and pull fire off you. SEND BACK returns every wingman; they burn for home at full thrust and repair while docked.',
    'Fall low on hull and your squad may answer a mayday unasked. While they hold the line, Send back stays locked until you recover.',
  ].join('\n\n')],
  ['STAYING ALIVE', [
    'When your ship goes down, choose: revive, or lead one of your companion ships at whatever hull it has left. Each level grants three free revives (the green icons, top right). After that a revive costs 10 Alien Tech, then 20, then 40.',
    'A revived ship returns clear of the fight, with a few seconds of protection. Opening fire ends it early.',
    'The arena ends at comms range, a faint ring out in the dark. Cross it and you have ten seconds to return before the signal, and the ship, are lost for good.',
    'Before a boss there is a pause. Refit in FLEET (repairs, upgrades, power-ups) or ADVANCE when you are ready. The swarm will wait; it will not get easier.',
  ].join('\n\n')],
  ['RANK', [
    'Every pilot starts Unranked. Clear five campaign levels in good form and Command gives you a first rank; from there each step takes steady recent flying and three orders, listed under RANK ORDERS in the Fleet. Hours alone earn nothing.',
    'You are judged on survival, gunnery, evasion, tempo, targets, composure, discipline and teamwork. Call wingmen before you are desperate, shoot enemies off their tail, and send them home before they break.',
    'Higher ranks face tougher aliens and faster shots. Keep flying below your rank and it goes under review, then it is lost. Learner and Endless levels do not count; walking out of a level counts as a loss.',
  ].join('\n\n')],
  ['FLEET AND ECONOMY', [
    'EXP comes from every kill and every cleared level. It buys ships, repairs, fleet slots and power-up packs in the Store.',
    'Alien Tech is rare: bosses and big kills drop it. Upgrades need both, and specials need Tech alone: open them from any ship card in the Store, eight per ship, four in battle.',
    'A destroyed wingman is wrecked until repaired. Pack up to three power-ups before a level and trigger them from the buttons above FIRE. The zoom button (Z on a keyboard) switches to a close view of your ship. The Threat Director adjusts the swarm to how well you fly: the better you are, the harder it pushes.',
  ].join('\n\n')],
  ['KNOW YOUR ENEMY', [
    'Stingers wind up, then dash through you. Lancer Drones paint a red line before they fire. Splitters burst into Spawnlings. Cloakers are invisible until close.',
    'Juggernauts carry a frontal shield that cracks as they bleed; flank them. Near death they arm, and anything that drifts too close goes with them.',
    'Medic Carriers heal everything nearby. Burning aliens cannot be healed, and an EMP shuts the beams off. Bosses (Mothership, Mother Medic, Hive Queen, Juggernaut Alpha, Leviathan, TITAN) each break a different rule. Learn which.',
  ].join('\n\n')],
];

const CREDITS = [
  'TITAN DOOM',
  'An Elfinmaple Entertainment game',
  '',
  'GAME DESIGN AND ART DIRECTION  ·  Elfinmaple Entertainment',
  'SHIP, ALIEN, BOSS, HANGAR AND DOOR ART  ·  Elfinmaple Entertainment',
  'SOUND AND MUSIC  ·  Recordings chosen by Elfinmaple Entertainment, battle score synthesised live',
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
    MenuTutor.attach(this, 'info', data);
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
      text(this, width / 2 - 640, 290, body, 25).setWordWrapWidth(1280).setLineSpacing(8),
    ]);
  }
}
