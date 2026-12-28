/**
 * Specials hologram: the eight powers of one ship type on the left, the chosen
 * one explained on the right, and the four battle slots along the bottom.
 *
 * Opened from the Store (`shop`: buy and equip) and from the Fleet (equip
 * only). It shows the rules in meta/fleet.ts and reports results through `act`.
 */
import Phaser from 'phaser';
import { uiClick } from '../audio/sounds';
import { COLORS } from '../config/display';
import { SHIPS, type ShipId } from '../config/ships';
import { LOADOUT_SIZE, SHIP_SPECIALS, type SpecialDef } from '../config/specials';
import { buySpecial, toggleSpecial, type Result } from '../meta/fleet';
import type { Profile } from '../platform/profile';
import { TEX } from '../render/textures';
import { drawHoloTile, HOLO, HoloButton, holoCollapse, holoOpen } from './holo';
import { text } from './screen';
import { drawSpecialIcon } from './specialIcons';

const W = 1680;
const H = 980;
const TILE_W = 340;
const TILE_H = 100;
const TILE_GAP = 14;
const LEFT = -640;
const RIGHT = 640;
/** Where the explanation starts. */
const INFO = 100;
const TOP = -196;

export interface SpecialsOptions {
  profile: Profile;
  ship: ShipId;
  shop: boolean;
  /** Saves and makes the sound; the panel itself says what happened. `bought`: money changed hands. */
  act: (r: Result, bought: boolean) => void;
}

export function showSpecials(scene: Phaser.Scene, o: SpecialsOptions): void {
  const { width, height } = scene.scale;
  const kit = o.profile.specials[o.ship];
  const all = SHIP_SPECIALS[o.ship];
  const k = Math.min(1, (width - 40) / W, (height - 40) / H);
  let note = { text: '', good: true };
  let chosen = all.find((d) => kit.loadout.includes(d.id)) ?? all[0]!;

  const dim = scene.add.rectangle(width / 2, height / 2, width * 2, height * 2, 0x02040a, 0.7).setInteractive().setDepth(690).setAlpha(0);
  const back = scene.add.rectangle(0, 0, W * 0.93, H * 0.9, 0x04141c, 0.88).setInteractive();
  const frame = scene.add.image(0, 0, TEX.holoPanel).setDisplaySize(W, H).setAlpha(0.9);
  let content = scene.add.container(0, 0);
  const root = scene.add.container(width / 2, height / 2, [back, frame, content]).setScale(k).setDepth(700);
  const close = () => {
    scene.tweens.add({ targets: dim.disableInteractive(), alpha: 0, duration: 380, onComplete: () => dim.destroy() });
    holoCollapse(scene, root, () => root.destroy());
  };
  dim.on('pointerup', close);

  const draw = (): void => {
    content.destroy();
    content = scene.add.container(0, 0);
    root.add(content);
    const put = <T extends Phaser.GameObjects.GameObject>(x: T): T => {
      content.add(x);
      return x;
    };
    const say = (x: number, y: number, s: string, size: number, color: string = HOLO.text) => put(text(scene, x, y, s, size, color));

    say(0, -334, `${SHIPS[o.ship].name.toUpperCase()} SPECIALS`, 38, HOLO.bright).setOrigin(0.5);
    say(0, -290, `Take up to ${LOADOUT_SIZE} into battle. They appear around the FIRE button.`, 18, HOLO.dim).setOrigin(0.5);
    say(RIGHT, -290, `◆ ${o.profile.tech}`, 26, HOLO.bright).setOrigin(1, 0.5);

    all.forEach((d, i) => {
      const x = LEFT + TILE_W / 2 + (i % 2) * (TILE_W + TILE_GAP);
      const y = TOP + Math.floor(i / 2) * (TILE_H + TILE_GAP);
      put(tile(d, x, y));
    });
    info(put, say);

    const y = 292;
    const size = 84;
    say(LEFT + 60, y, 'IN BATTLE', 18, HOLO.dim).setOrigin(0, 0.5);
    for (let i = 0; i < LOADOUT_SIZE; i++) {
      const d = all.find((a) => a.id === kit.loadout[i]);
      const g = scene.add.graphics();
      drawHoloTile(g, size, size, !!d && d === chosen);
      if (d) drawSpecialIcon(g, d.icon, 0, 0, 25, HOLO.light);
      else g.lineStyle(2, HOLO.light, 0.3).lineBetween(-9, 0, 9, 0).lineBetween(0, -9, 0, 9);
      const slot = put(scene.add.container(LEFT + 246 + i * (size + 16), y, [g]).setSize(size, size));
      if (d) slot.setInteractive({ useHandCursor: true }).on('pointerup', () => choose(d));
    }
    put(new HoloButton(scene, (INFO + RIGHT) / 2, y, 'CLOSE', close, { width: 300, height: 66, fontSize: 24 }));
  };

  const choose = (d: SpecialDef): void => {
    uiClick();
    note = { text: '', good: true };
    chosen = d;
    draw();
  };

  const tile = (d: SpecialDef, x: number, y: number): Phaser.GameObjects.Container => {
    const owned = kit.owned.includes(d.id);
    const slot = kit.loadout.indexOf(d.id);
    const g = scene.add.graphics();
    drawHoloTile(g, TILE_W, TILE_H, d === chosen);
    drawSpecialIcon(g, d.icon, -TILE_W / 2 + 52, 0, 28, HOLO.light, owned || d === chosen ? 1 : 0.6);
    const name = text(scene, -TILE_W / 2 + 98, -16, d.name.toUpperCase(), 21, d === chosen ? HOLO.bright : HOLO.text).setOrigin(0, 0.5);
    name.setScale(Math.min(1, (TILE_W - 114) / name.width));
    const state = slot >= 0 ? `IN SLOT ${slot + 1}` : owned ? 'OWNED' : `◆ ${d.tech}`;
    const note = text(scene, -TILE_W / 2 + 98, 18, state, 18, slot >= 0 ? COLORS.comm : HOLO.dim).setOrigin(0, 0.5);
    return scene.add.container(x, y, [g, name, note]).setSize(TILE_W, TILE_H).setInteractive({ useHandCursor: true }).on('pointerup', () => choose(d));
  };

  const info = (put: (x: Phaser.GameObjects.GameObject) => unknown, say: (x: number, y: number, s: string, size: number, color?: string) => Phaser.GameObjects.Text): void => {
    const d = chosen;
    const g = scene.add.graphics();
    put(g);
    drawSpecialIcon(g, d.icon, INFO + 46, TOP - 4, 42, HOLO.light);
    say(INFO + 112, TOP - 20, d.name.toUpperCase(), 32, HOLO.bright).setOrigin(0, 0.5);
    say(INFO + 112, TOP + 20, `COOLDOWN ${d.cooldown} s`, 19, HOLO.dim).setOrigin(0, 0.5);
    g.lineStyle(1, HOLO.light, 0.4).lineBetween(INFO, TOP + 58, RIGHT, TOP + 58);
    const blurb = say(INFO, TOP + 76, d.blurb, 21).setWordWrapWidth(RIGHT - INFO).setLineSpacing(5);
    let y = TOP + 76 + blurb.height + 22;
    for (const [sign, line, color] of [['+', d.pro, COLORS.comm], ['–', d.con, COLORS.warn]] as const) {
      say(INFO, y, sign, 24, color);
      y += say(INFO + 30, y + 2, line, 19, color).setWordWrapWidth(RIGHT - INFO - 30).height + 14;
    }

    say((INFO + RIGHT) / 2, 110, note.text, 19, note.good ? COLORS.comm : '#ff9aa4').setOrigin(0.5);

    const owned = kit.owned.includes(d.id);
    const inSlot = kit.loadout.includes(d.id);
    const hasShip = o.profile.fleet.some((s) => s.type === o.ship);
    const label = owned
      ? inSlot ? 'TAKE OUT OF BATTLE SLOT' : 'PUT IN BATTLE SLOT'
      : !o.shop ? 'SOLD IN THE STORE' : hasShip ? `BUY FOR ${d.tech} ALIEN TECH` : `YOU NEED A ${SHIPS[o.ship].name.toUpperCase()} FIRST`;
    const can = owned || (o.shop && hasShip);
    put(new HoloButton(scene, (INFO + RIGHT) / 2, 168, label, () => {
      const r = owned ? toggleSpecial(o.profile, d) : buySpecial(o.profile, d);
      note = r.ok ? { text: owned ? (inSlot ? 'TAKEN OUT' : 'READY FOR BATTLE') : 'IT IS YOURS', good: true } : { text: r.reason, good: false };
      o.act(r, !owned);
      draw();
    }, { width: RIGHT - INFO, height: owned ? 72 : 88, fontSize: owned ? 24 : 28, enabled: can, primary: true, buy: !owned && can && d.tech <= o.profile.tech, sound: () => undefined }));
  };

  draw();
  scene.tweens.add({ targets: dim, alpha: 1, duration: 220 });
  holoOpen(scene, root);
}
