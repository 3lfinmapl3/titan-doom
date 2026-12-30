/**
 * Asset keys, the preload list, and procedurally generated textures (glows,
 * rings, stars), created once at boot. Painted v1 art lives in assets/v1 and
 * is produced from the raw paintings by tools/process-art.ps1.
 */
import Phaser from 'phaser';
import type { AlienId } from '../config/aliens';
import { RANK_TIERS } from '../config/ranks';
import type { ShipId } from '../config/ships';
import { PIECES } from '../sim/hazards/HazardField';
import { shieldStrength } from '../sim/combat';
import { jawsOpen } from '../sim/systems/wreckers';
import type { Alien } from '../sim/types';
import { BARROW_POSES, VOSS_POSES, type Pose } from '../story/poses';
import { PRACTICE_DRONES, practiceLook } from '../story/practice';
import { DEVICE_KINDS, ROCK_LOOKS, deviceTexture, rockTexture } from './hazardTextures';

export const DECK_PICTURES = ['hub', 'voss', 'barrow', 'table', 'ship', 'wall', 'recorder'] as const;
export type DeckPicture = (typeof DECK_PICTURES)[number];
export const GALLERY_PICTURES = ['hub', 'glass', 'gate', 'little'] as const;
export type GalleryPicture = (typeof GALLERY_PICTURES)[number];

export const TEX = {
  glow: 'fx-glow',
  spark: 'fx-spark',
  /** Sheets of painted frames (SHEETS): an explosion from burst to embers, clouds of smoke, torn-off pieces. */
  fire: 'fx-fire',
  smoke: 'fx-smoke',
  wreckSmall: 'fx-wreck-small',
  wreckBig: 'fx-wreck-big',
  /** A ragged cloud, tinted into fire or smoke. */
  puff: 'fx-puff',
  ring: 'fx-ring',
  streak: 'fx-streak',
  flame: 'fx-flame',
  stars: 'fx-stars',
  starsFar: 'fx-stars-far',
  tech: 'item-tech',
  capsule: 'item-capsule',
  battleBg: (i: number) => `bg-battle-${i}`,
  menu: (layer: number) => `menu-${layer}`,
  doorLeft: 'door-left',
  doorRight: 'door-right',
  studioLogo: 'studio-logo',
  commPanel: 'comm-panel',
  commander: 'commander',
  portrait: (who: 'pilot' | 'voss' | 'barrow' | 'watch' | 'hauler' | 'little') => `portrait-${who}`,
  titanHull: 'titan-hull',
  titanWound: 'titan-wound',
  titanFull: 'titan-full',
  titanTower: 'titan-tower',
  stationHull: 'station-hull',
  stationBay: 'station-bay',
  traffic: (i: number) => `traffic-${i}`,
  /** Medal for a rank tier, 0..7. */
  medal: (tier: number) => `medal-${tier}`,
  revive: 'revive',
  statsPanel: 'stats-panel',
  holoPanel: 'holo-panel',
  console: 'console-display',
  button: 'button-plate',
  buttonBuy: 'button-buy',
  badge: 'badge-alert',
  /** ACT I, mission 2. */
  hangarPads: 'story-hangar-pads',
  hangarWindow: 'story-hangar-window',
  hangarCup: 'story-hangar-cup',
  barrowWorking: 'story-barrow-working',
  barrowBill: 'story-barrow-bill',
  helmet: 'story-helmet',
  gate: 'story-gate',
  juggernautCracked: 'alien-juggernaut-cracked',
  juggernautBare: 'alien-juggernaut-bare',
  /** The Wreckers, their weapons, and the pictures that came with them (assets/v4). */
  crusherOpen: 'wrecker-crusher-open',
  saw: 'wrecker-saw',
  hook: 'wrecker-hook',
  barrowDrill: 'story-barrow-drill',
  barrowStanding: 'story-barrow-standing',
  barrowWing: 'story-barrow-wing',
  /** ACT I, mission 3 (assets/v6): the deck, the gallery, the Hammer, Sable's ship and the violet lamp. */
  barrowUpright: 'story-barrow-upright',
  deck: (part: DeckPicture) => `story-deck-${part}`,
  gallery: (part: GalleryPicture) => `story-gallery-${part}`,
  hammerPads: 'story-hammer-pads',
  sablePass: 'story-sable-pass',
  sableSeat: 'story-sable-seat',
  sableBuckle: 'story-sable-buckle',
  sableTail: 'story-sable-tail',
  lampViolet: 'story-lamp-violet',
  /** Assets/v7: people in poses, and what is left of Sable's ship. */
  pose: (pose: Pose) => `story-pose-${pose}`,
  sableNose: 'story-sable-nose',
  sablePad: 'story-sable-pad',
  hammerScrap: 'ship-hammer-scrap',
  trophyWrecker: 'wrecker-trophy',
  wreckRib: (i: 1 | 2) => `film-wreck-rib-${i}`,
  wreckMouth: 'film-wreck-mouth',
  hiveQueen: 'boss-hive-queen',
  leviathan: (part: 'head' | 'body' | 'tail') => `boss-leviathan-${part}`,
  ship: (id: ShipId, tier = 0) => `ship-${id}-${tier}`,
  alien: (id: AlienId) => `alien-${id}`,
} as const;

/** Battle backdrops, cycled by level. */
export const BATTLE_BACKGROUNDS = 4;

const ALIEN_FILE: Partial<Record<AlienId, string>> = { spawn: 'spawnling' };

/** Everyone who isn't in an assets/alien_*.png file: boss parts, and the Wreckers. */
const ALIEN_ART: Partial<Record<AlienId, string>> = {
  leviathanHead: TEX.leviathan('head'),
  leviathanBody: TEX.leviathan('body'),
  leviathanTail: TEX.leviathan('tail'),
  ripper: 'wrecker-ripper',
  hookjaw: 'wrecker-hookjaw',
  snatcher: 'wrecker-snatcher',
  slinger: 'wrecker-slinger',
  welder: 'wrecker-welder',
  crusher: 'wrecker-crusher',
};

/** Texture for an alien in its current state (damage stages, boss art). */
export function alienTexture(a: Alien): string {
  if (a.def.look) return a.def.look;
  if (a.def.boss?.id === 'hiveQueen') return TEX.hiveQueen;
  if (jawsOpen(a)) return TEX.crusherOpen;
  const art = ALIEN_ART[a.def.id];
  if (art) return art;
  if (a.def.shield && a.def.id === 'juggernaut') {
    const s = shieldStrength(a);
    if (s <= 0) return TEX.juggernautBare;
    if (s <= 0.5) return TEX.juggernautCracked;
  }
  return TEX.alien(a.def.id);
}

export function preloadAssets(scene: Phaser.Scene, ships: readonly ShipId[], aliens: readonly AlienId[]): void {
  for (const id of ships) {
    for (let t = 0; t < 4; t++) scene.load.image(TEX.ship(id, t), `assets/ship_${id}_t${t}.png`);
  }
  for (const id of aliens) if (!ALIEN_ART[id]) scene.load.image(TEX.alien(id), `assets/alien_${ALIEN_FILE[id] ?? id}.png`);
  for (let i = 0; i < BATTLE_BACKGROUNDS; i++) scene.load.image(TEX.battleBg(i), `assets/v1/bg_battle_${i + 1}.jpg`);
  scene.load.image(TEX.menu(1), 'assets/v1/menu_1.jpg');
  for (const layer of [2, 3, 4]) scene.load.image(TEX.menu(layer), `assets/v1/menu_${layer}.png`);
  scene.load.image(TEX.commPanel, 'assets/v1/comm_panel.png');
  scene.load.image(TEX.commander, 'assets/v2/suit_voss.png');
  preloadV2(scene);
  preloadV3(scene);
  preloadV4(scene);
  preloadV5(scene);
  preloadV6(scene);
  preloadV7(scene);
  for (let t = 0; t < RANK_TIERS.length; t++) scene.load.image(TEX.medal(t), `assets/v1/medal_${t + 1}.png`);
  scene.load.image(TEX.revive, 'assets/v1/revive.png');
  scene.load.image(TEX.statsPanel, 'assets/v1/stats_panel.png');
  scene.load.image(TEX.holoPanel, 'assets/v1/holo_panel.png');
  scene.load.image(TEX.console, 'assets/v1/console_display.jpg');
  scene.load.image(TEX.button, 'assets/v1/button.png');
  scene.load.image(TEX.doorLeft, 'assets/v1/door_left.jpg');
  scene.load.image(TEX.doorRight, 'assets/v1/door_right.jpg');
  scene.load.image(TEX.juggernautCracked, 'assets/v1/alien_juggernaut_cracked.png');
  scene.load.image(TEX.juggernautBare, 'assets/v1/alien_juggernaut_bare.png');
  scene.load.image(TEX.hiveQueen, 'assets/v1/boss_hive_queen.png');
  for (const part of ['head', 'body', 'tail'] as const) scene.load.image(TEX.leviathan(part), `assets/v1/boss_leviathan_${part}.png`);
  scene.load.image(TEX.tech, 'assets/item_alien_tech.png');
  scene.load.image(TEX.capsule, 'assets/item_powerup_capsule.png');
}

/** Painted frames in a sheet: how many, and the edge of one in pixels. */
export const SHEETS = {
  fire: { file: 'fx_fire.jpg', frames: 9, size: 256 },
  smoke: { file: 'fx_smoke.png', frames: 4, size: 256 },
  wreckSmall: { file: 'fx_wreck_small.png', frames: 16, size: 128 },
  wreckBig: { file: 'fx_wreck_big.png', frames: 9, size: 192 },
} as const;

function preloadV3(scene: Phaser.Scene): void {
  const load = (key: string, file: string): void => void scene.load.image(key, `assets/v3/${file}`);
  for (const [name, { file, size }] of Object.entries(SHEETS)) {
    scene.load.spritesheet(TEX[name as keyof typeof SHEETS], `assets/v3/${file}`, { frameWidth: size, frameHeight: size });
  }
  load(TEX.buttonBuy, 'button_buy.png');
  load(TEX.badge, 'badge_alert.png');
  load(TEX.portrait('barrow'), 'portrait_barrow.jpg');
  load(TEX.hangarPads, 'hangar_pads.jpg');
  load(TEX.hangarWindow, 'hangar_window.jpg');
  load(TEX.hangarCup, 'hangar_cup.jpg');
  load(TEX.barrowWorking, 'barrow_working.jpg');
  load(TEX.barrowBill, 'barrow_bill.jpg');
  load(TEX.helmet, 'helmet_frame.png');
  for (let i = 0; i < PRACTICE_DRONES; i++) load(practiceLook(i), `practice_${i}.png`);
  load(TEX.gate, 'yard_gate.png');
}

/** Made by tools/process-art-v5.ps1. */
function preloadV5(scene: Phaser.Scene): void {
  scene.load.image(TEX.barrowDrill, 'assets/v5/barrow_drill.jpg');
  scene.load.image(TEX.barrowStanding, 'assets/v5/barrow_standing.jpg');
}

/** Made by tools/process-art-v6.ps1. */
function preloadV6(scene: Phaser.Scene): void {
  const load = (key: string, file: string): void => void scene.load.image(key, `assets/v6/${file}`);
  for (const who of ['watch', 'hauler', 'little'] as const) load(TEX.portrait(who), `portrait_${who}.jpg`);
  for (const part of DECK_PICTURES) if (part !== 'voss') load(TEX.deck(part), `deck_${part}.jpg`);
  for (const part of GALLERY_PICTURES) load(TEX.gallery(part), `gallery_${part}.jpg`);
  load(TEX.barrowUpright, 'barrow_upright.jpg');
  load(TEX.sablePass, 'sable_pass.png');
  load(TEX.sableSeat, 'sable_seat.jpg');
  load(TEX.sableBuckle, 'sable_buckle.jpg');
  load(TEX.sableTail, 'sable_tail.png');
  load(TEX.lampViolet, 'lamp_violet.png');
  load(TEX.hammerScrap, 'ship_hammer_scrap.png');
  load(TEX.trophyWrecker, 'wrecker_trophy.png');
}

/** Made by tools/process-art-v7.ps1. */
function preloadV7(scene: Phaser.Scene): void {
  const load = (key: string, file: string): void => void scene.load.image(key, `assets/v7/${file}`);
  for (const pose of [...BARROW_POSES.map((p) => `barrow_${p}` as const), ...VOSS_POSES.map((p) => `voss_${p}` as const)]) load(TEX.pose(pose), `${pose}.png`);
  load(TEX.deck('voss'), 'deck_window.jpg');
  load(TEX.hammerPads, 'hammer_pads_empty.jpg');
  load(TEX.sablePad, 'sable_pad.jpg');
  load(TEX.sableNose, 'sable_nose.png');
}

/** Made by tools/process-art-v4.ps1, which puts stand-ins in for paintings that aren't there yet. */
function preloadV4(scene: Phaser.Scene): void {
  const load = (key: string, file: string): void => void scene.load.image(key, `assets/v4/${file}`);
  for (const id of ['ripper', 'hookjaw', 'snatcher', 'slinger', 'welder', 'crusher'] as const) load(ALIEN_ART[id]!, `wrecker_${id}.png`);
  load(TEX.crusherOpen, 'wrecker_crusher_open.png');
  load(TEX.saw, 'wrecker_saw.png');
  load(TEX.hook, 'wrecker_hook.png');
  load(TEX.barrowWing, 'barrow_wing.jpg');
  for (const i of [1, 2] as const) load(TEX.wreckRib(i), `wreck_rib_${i}.png`);
  load(TEX.wreckMouth, 'wreck_mouth.png');
}

/** Ships seen around the station. */
export const TRAFFIC = 6;

function preloadV2(scene: Phaser.Scene): void {
  const load = (key: string, file: string): void => void scene.load.image(key, `assets/v2/${file}`);
  load(TEX.portrait('pilot'), 'portrait_hero_1.jpg');
  load(TEX.portrait('voss'), 'portrait_voss.jpg');
  load(TEX.titanHull, 'titan_hull.jpg');
  load(TEX.titanWound, 'titan_wound.png');
  load(TEX.titanFull, 'titan_full.png');
  load(TEX.titanTower, 'titan_tower.png');
  load(TEX.stationHull, 'station_hull.jpg');
  load(TEX.stationBay, 'station_bay.png');
  for (let i = 0; i < TRAFFIC; i++) load(TEX.traffic(i), `traffic_${i}.png`);
  for (const look of ROCK_LOOKS) for (let i = 0; i < PIECES; i++) load(rockTexture(look, i), `${look}_${i}.png`);
  for (const kind of DEVICE_KINDS) load(deviceTexture(kind), `${kind}.png`);
}

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  paint(tex.getContext());
  tex.refresh();
}

export function generateTextures(scene: Phaser.Scene): void {
  canvasTexture(scene, TEX.puff, 128, 128, (ctx) => {
    // Many small soft blobs, denser in the middle: no clean edge anywhere.
    let s = 9;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() ** 0.8 * 40;
      const r = 9 + rnd() * 15 * (1 - d / 60);
      const [x, y] = [64 + Math.cos(a) * d, 64 + Math.sin(a) * d];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.2 + rnd() * 0.3})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
  });
  canvasTexture(scene, TEX.glow, 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });

  canvasTexture(scene, TEX.spark, 16, 16, (ctx) => {
    const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 16);
  });

  canvasTexture(scene, TEX.ring, 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Horizontal streak: bright core, soft ends. Used for bolts, rails and lasers.
  canvasTexture(scene, TEX.streak, 64, 16, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(32, 8, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Thruster flame: hot at the nozzle (right edge), tapering and fading to the left.
  canvasTexture(scene, TEX.flame, 96, 48, (ctx) => {
    for (let x = 0; x < 96; x++) {
      const k = x / 95;
      const half = 24 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5) * (k > 0.9 ? 1 - (k - 0.9) * 4 : 1);
      const g = ctx.createLinearGradient(0, 24 - half, 0, 24 + half);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${k * k})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 24 - half, 1, half * 2);
    }
  });

  starTexture(scene, TEX.stars, 512, 90, 1.6, 2.6);
  starTexture(scene, TEX.starsFar, 512, 160, 0.6, 1.4);
}

function starTexture(scene: Phaser.Scene, key: string, size: number, count: number, rMin: number, rMax: number): void {
  // Deterministic layout so the sky looks the same every run.
  let seed = key.length * 9301;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  canvasTexture(scene, key, size, size, (ctx) => {
    for (let i = 0; i < count; i++) {
      const r = rMin + rand() * (rMax - rMin);
      ctx.fillStyle = `rgba(${200 + rand() * 55 | 0},${210 + rand() * 45 | 0},255,${0.35 + rand() * 0.6})`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

