/**
 * Squad command controls:
 * - COMMAND button opens a radial menu of docked companions; tapping one calls
 *   it in (costs Command meter).
 * - SEND BACK button returns every companion in one tap (locked after an
 *   emergency call until the player recovers above 50% hull).
 * - The Command meter ring around the COMMAND button shows what calls cost.
 */
import Phaser from 'phaser';
import { uiDeny } from '../audio/sounds';
import { COLORS, FONT } from '../config/display';
import { COMMAND_CALL_COST, COMMAND_MAX } from '../config/squad';
import type { Ship } from '../sim/types';
import type { World } from '../sim/World';

const BTN = 64;
const RADIAL = 190;

export class CommandMenu {
  private readonly root: Phaser.GameObjects.Container;
  private readonly meter: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly sendBack: Phaser.GameObjects.Container;
  private readonly sendBackG: Phaser.GameObjects.Graphics;
  private readonly sendBackLabel: Phaser.GameObjects.Text;
  private radial: Phaser.GameObjects.Container | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, depth: number) {
    this.meter = scene.add.graphics();
    this.label = scene.add.text(0, 0, 'CMD', { fontFamily: FONT, fontSize: '24px', color: COLORS.uiText, align: 'center' }).setOrigin(0.5);
    this.root = scene.add.container(0, 0, [this.meter, this.label]).setDepth(depth);
    this.root.setInteractive(new Phaser.Geom.Circle(0, 0, BTN * 1.3), Phaser.Geom.Circle.Contains);
    this.root.on('pointerup', () => {
      if (this.radial) this.closeRadial();
      else if (this.world.noSignal) uiDeny();
      else this.openRadial();
    });

    this.sendBackG = scene.add.graphics();
    this.sendBackLabel = scene.add.text(0, 0, 'SEND\nBACK', { fontFamily: FONT, fontSize: '18px', color: COLORS.uiText, align: 'center' }).setOrigin(0.5);
    this.sendBack = scene.add.container(0, 0, [this.sendBackG, this.sendBackLabel]).setDepth(depth);
    this.sendBack.setInteractive(new Phaser.Geom.Circle(0, 0, 58), Phaser.Geom.Circle.Contains);
    this.sendBack.on('pointerup', () => {
      if (this.world.squad.sendBackLocked || this.world.noSignal) uiDeny();
      else this.world.sendBackAllCompanions();
    });
  }

  layout(width: number, height: number): void {
    const fireX = width - Math.max(230, width * 0.11);
    this.root.setPosition(fireX - 230, height - 120);
    this.sendBack.setPosition(fireX - 230, height - 290);
    this.radial?.setPosition(this.root.x, this.root.y);
  }

  update(t: number): void {
    const sq = this.world.squad;
    const g = this.meter;
    const k = sq.meter / COMMAND_MAX;
    const dead = this.world.noSignal;
    if (dead) this.closeRadial();
    this.label.setText(dead ? 'NO\nSIGNAL' : 'CMD').setFontSize(dead ? 17 : 24).setColor(dead ? '#ff8a96' : COLORS.uiText);
    const canCall = !dead && sq.meter >= COMMAND_CALL_COST && this.world.callable().length > 0;
    g.clear();
    g.fillStyle(0x0a1830, 0.75).fillCircle(0, 0, BTN);
    g.lineStyle(4, dead ? 0xff5466 : 0x2a4a6a, 1).strokeCircle(0, 0, BTN);
    g.lineStyle(8, canCall ? 0x3dffc5 : 0x5a7a9a, canCall ? 0.8 + 0.2 * Math.sin(t * 5) : 0.8);
    g.beginPath();
    g.arc(0, 0, BTN + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.strokePath();
    // Tick showing what one call costs.
    const ca = -Math.PI / 2 + Math.PI * 2 * (COMMAND_CALL_COST / COMMAND_MAX);
    g.lineStyle(3, 0xffffff, 0.6).lineBetween(Math.cos(ca) * (BTN + 2), Math.sin(ca) * (BTN + 2), Math.cos(ca) * (BTN + 15), Math.sin(ca) * (BTN + 15));

    const fielded = this.world.ships.some((s) => s !== this.world.player && (s.status === 'active' || s.status === 'inbound'));
    const locked = dead || sq.sendBackLocked;
    this.sendBack.setVisible(fielded);
    const sg = this.sendBackG;
    sg.clear();
    sg.fillStyle(locked ? 0x2a1010 : 0x10202a, 0.75).fillCircle(0, 0, 48);
    sg.lineStyle(3, locked ? 0xff5466 : 0x7fd8ff, 0.9).strokeCircle(0, 0, 48);
    this.sendBackLabel.setText(dead ? 'NO\nSIGNAL' : locked ? 'LOCKED' : 'SEND\nBACK').setColor(locked ? '#ff8a96' : COLORS.uiText);

    if (this.radial) this.refreshRadial();
  }

  private openRadial(): void {
    const ships = this.world.ships.filter((s) => s !== this.world.player);
    const items: Phaser.GameObjects.GameObject[] = [];
    // Fan the ships out above-left of the button (thumb-friendly).
    ships.forEach((s, i) => {
      const a = Math.PI + (Math.PI / 2) * (ships.length === 1 ? 0.5 : i / (ships.length - 1));
      const x = Math.cos(a) * RADIAL;
      const y = Math.sin(a) * RADIAL;
      const node = this.scene.add.container(x, y).setName(`ship-${s.id}`);
      const g = this.scene.add.graphics().setName('g');
      const label = this.scene.add.text(0, 0, s.def.name.toUpperCase(), { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5).setName('label');
      const sub = this.scene.add.text(0, 22, '', { fontFamily: FONT, fontSize: '13px', color: COLORS.uiDim }).setOrigin(0.5).setName('sub');
      node.add([g, label, sub]);
      node.setInteractive(new Phaser.Geom.Circle(0, 0, 56), Phaser.Geom.Circle.Contains);
      node.on('pointerup', () => {
        if (!this.nodeState(s).enabled) uiDeny();
        if (s.status === 'docked') {
          this.world.callIn(s.id);
          this.closeRadial();
        } else if (s.status === 'active' || s.status === 'inbound') {
          this.world.sendBack(s.id);
          this.closeRadial();
        }
      });
      items.push(node);
    });
    this.radial = this.scene.add.container(this.root.x, this.root.y, items).setDepth(this.root.depth + 1);
    this.refreshRadial();
  }

  private refreshRadial(): void {
    if (!this.radial) return;
    for (const node of this.radial.list as Phaser.GameObjects.Container[]) {
      const id = Number(node.name.slice(5));
      const s = this.world.ships.find((x) => x.id === id);
      if (!s) continue;
      const g = node.getByName('g') as Phaser.GameObjects.Graphics;
      const sub = node.getByName('sub') as Phaser.GameObjects.Text;
      const { text, color, enabled } = this.nodeState(s);
      g.clear();
      g.fillStyle(0x08121e, 0.9).fillCircle(0, 0, 52);
      g.lineStyle(4, enabled ? s.def.color : 0x44556a, 1).strokeCircle(0, 0, 52);
      g.fillStyle(s.def.color, 0.8).fillRect(-30, 34, 60 * (s.hull / s.maxHull), 5);
      sub.setText(text).setColor(color);
    }
  }

  private nodeState(s: Ship): { text: string; color: string; enabled: boolean } {
    switch (s.status) {
      case 'docked': {
        const ok = this.world.squad.meter >= COMMAND_CALL_COST;
        return { text: ok ? 'CALL IN' : 'LOW CMD', color: ok ? '#3dffc5' : '#ff8a96', enabled: ok };
      }
      case 'active':
      case 'inbound':
        return this.world.squad.sendBackLocked
          ? { text: 'LOCKED', color: '#ff8a96', enabled: false }
          : { text: 'SEND BACK', color: '#7fd8ff', enabled: true };
      case 'returning':
        return { text: 'RETURNING', color: COLORS.uiDim, enabled: false };
      case 'wrecked':
        return { text: 'WRECKED', color: '#ff5466', enabled: false };
      case 'scrapped':
        return { text: 'LOST', color: '#ff5466', enabled: false };
    }
  }

  private closeRadial(): void {
    this.radial?.destroy();
    this.radial = null;
  }
}
