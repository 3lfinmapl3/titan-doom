// ============================================================
// TITAN DOOM v0.4 — all tuning data lives in this file.
// Change numbers here to rebalance; no game logic below.
// ============================================================
const W = 450, H = 800, HUD = 58;
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b, c, d) => Math.hypot(c - a, d - b);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
const pick = arr => arr[Math.random() * arr.length | 0];

// ---------- Economy ----------
// Alien Tech is the rare currency: 40 AT buys what 150 EXP buys.
const AT_RATE = 40 / 150;
const atPrice = exp => Math.ceil(exp * AT_RATE);
const START_EXP = 250;
const UPG_COST = [200, 450, 800];   // EXP to reach tier 1, 2, 3
const SLOT2_COST = 300;             // EXP to unlock a ship's second super slot
const SELL_RATE = .75;              // refund 75% of everything spent on a ship
const REPAIR_BASE = 20, REPAIR_PER_TIER = 15; // EXP to repair a ship from 0 to full
const SALVAGE_HP = .5;              // destroyed ships come back at 50% hull

// EXP earnings
const EXP_PER_5_KILLS = 12;
const EXP_WAVE = (lvl) => 20 + 6 * lvl;
const EXP_SPEED_MAX = 25;           // bonus for clearing a wave fast
const EXP_LEVEL = (lvl) => 50 * lvl;

// ---------- Squad ----------
const MAX_SQUAD = 5;                // you + 4 companions
const TIER_SIZE = [.8, .93, 1.06, 1.2];
const TIER_HP = [1, 1.4, 1.9, 2.5];
const TIER_DMG = [1, 1.3, 1.7, 2.2];
const SHIELD = {dur: 2.5, cd: 10};
const PROTECT = {dur: 2, cd: 5};    // companions rush to defend you when you're hit
const SWAP_CD = 4;
const HEAT_LOCK = 1.5;              // overheat lockout seconds (if overheat setting is on)

const SHIPS = {
  falcon:  {name: 'Falcon',  role: 'Interceptor',   col: '#38e8ff', hp: 120, spd: 250, r: 16, price: 0,
            weapon: 'pulse',   rate: .14, dmg: 9,  range: 340, heat: .045, turn: 11,
            desc: 'Aim-assisted pulse cannon. Shots curve toward the target.',
            supers: ['overdrive', 'seeker', 'lance']},
  hammer:  {name: 'Hammer',  role: 'Heavy gunship', col: '#ff9a3c', hp: 230, spd: 195, r: 19, price: 450,
            weapon: 'shotgun', rate: .6,  dmg: 7,  pellets: 6, range: 200, heat: .12, turn: 6,
            desc: 'Close-range shotgun bursts and the thickest hull.',
            supers: ['ram', 'shockwave', 'fortress']},
  viper:   {name: 'Viper',   role: 'Flamer',        col: '#4dff88', hp: 140, spd: 240, r: 16, price: 600,
            weapon: 'flame',   rate: .045, dmg: 3.2, range: 215, heat: .02, turn: 8,
            desc: 'Sprays fire: covers a wide area but each flame hits softly.',
            supers: ['napalm', 'nova', 'phoenix']},
  lancer:  {name: 'Lancer',  role: 'Sniper',        col: '#9db4ff', hp: 90,  spd: 220, r: 15, price: 650,
            weapon: 'rail',    rate: 1.1, dmg: 60, range: 560, heat: .3, turn: 7,
            desc: 'Slow railgun that pierces lines of enemies from very far away.',
            supers: ['megabeam', 'trirail', 'timeslow']},
  hornet:  {name: 'Hornet',  role: 'Missile boat',  col: '#ffd23c', hp: 120, spd: 230, r: 17, price: 750,
            weapon: 'missile', rate: .55, dmg: 15, range: 420, heat: .14, turn: 8,
            desc: 'Fires pairs of homing missiles with small blasts.',
            supers: ['swarm', 'cluster', 'dronewing']},
  tempest: {name: 'Tempest', role: 'Storm caller',  col: '#b47dff', hp: 110, spd: 230, r: 17, price: 900,
            weapon: 'arc',     rate: .7,  dmg: 17, chain: 4, range: 240, heat: .16, turn: 9,
            desc: 'Chain lightning that jumps between nearby enemies.',
            supers: ['emp', 'storm', 'overcharge']},
};
const SHIP_ORDER = Object.keys(SHIPS);

// Each ship unlocks one super per tier (T1, T2, T3). Two can be equipped (slot 2 must be bought).
const SUPERS = {
  overdrive:  {name: 'Overdrive',     cd: 14, desc: 'Double fire rate for 4s.'},
  seeker:     {name: 'Seeker Volley', cd: 16, desc: 'Fires 12 homing pulses at once.'},
  lance:      {name: 'Orbital Lance', cd: 24, desc: 'Huge strike on the densest enemy group.'},
  ram:        {name: 'Ram Dash',      cd: 9,  desc: 'Charge forward smashing everything in the way.'},
  shockwave:  {name: 'Shockwave',     cd: 14, desc: 'Blasts nearby aliens back and damages them.'},
  fortress:   {name: 'Fortress',      cd: 22, desc: 'Take 80% less damage and pull enemy fire for 5s.'},
  napalm:     {name: 'Napalm Wall',   cd: 15, desc: 'A burning wall across the screen ahead.'},
  nova:       {name: 'Inferno Nova',  cd: 14, desc: 'A ring of fire bursting outward.'},
  phoenix:    {name: 'Phoenix Dash',  cd: 20, desc: 'Untouchable dash that leaves a fire trail.'},
  megabeam:   {name: 'Mega Beam',     cd: 16, desc: 'A screen-length beam for 1.2s.'},
  trirail:    {name: 'Tri-Rail',      cd: 10, desc: 'Three heavy piercing rails at once.'},
  timeslow:   {name: 'Stasis Field',  cd: 24, desc: 'Every alien moves and shoots at half speed for 5s.'},
  swarm:      {name: 'Missile Swarm', cd: 14, desc: '16 homing missiles.'},
  cluster:    {name: 'Cluster Bomb',  cd: 15, desc: 'Big blast that scatters 6 bomblets.'},
  dronewing:  {name: 'Drone Wing',    cd: 24, desc: '2 attack drones orbit you for 10s.'},
  emp:        {name: 'EMP',           cd: 20, desc: 'Stuns every alien for 3s.'},
  storm:      {name: 'Storm Field',   cd: 16, desc: 'Lightning zone that follows you for 5s.'},
  overcharge: {name: 'Overcharge',    cd: 18, desc: 'Chain lightning through 12 targets.'},
};

// ---------- Aliens (advanced lifeforms) ----------
// cost = threat points used to build waves; at = Alien Tech drop chance; flee = can escape and return with an escort.
const ALIENS = {
  stinger:    {name: 'Stinger',       hp: 40,   spd: 105, r: 11, dmg: 9,  rate: .7,  col: '#ff3e6c', cost: 1,   at: .06, flee: 1, esc: 'drone',
               quirk: 'Flashes, then dashes into you.'},
  drone:      {name: 'Lancer Drone',  hp: 60,   spd: 65,  r: 13, dmg: 28, rate: 3.2, col: '#ff5ce1', cost: 2,   at: .08, flee: 1, esc: 'splitter', keep: 270,
               quirk: 'Shows a red line, then fires a laser along it. Dodge!'},
  splitter:   {name: 'Splitter',      hp: 95,   spd: 70,  r: 15, dmg: 10, rate: 1.8, col: '#ffb03e', cost: 2,   at: .08, flee: 1, esc: 'juggernaut', keep: 210,
               quirk: 'Splits into 3 fast spawnlings when killed.'},
  spawn:      {name: 'Spawnling',     hp: 18,   spd: 150, r: 7,  dmg: 6,  rate: .6,  col: '#ffb03e', cost: 0,   at: 0},
  juggernaut: {name: 'Juggernaut',    hp: 440,  spd: 36,  r: 24, dmg: 26, rate: 2.4, col: '#ff7a2f', cost: 5,   at: .25, windup: .6, slam: 55,
               quirk: 'Front shield blocks shots: hit it from the side. Glows before it slams.'},
  cloaker:    {name: 'Cloaker',       hp: 75,   spd: 100, r: 13, dmg: 22, rate: .9,  col: '#8f7aff', cost: 2.5, at: .15, flee: 1, esc: 'medic',
               quirk: 'Invisible until it gets close.'},
  medic:      {name: 'Medic Carrier', hp: 170,  spd: 50,  r: 18, dmg: 0,  rate: 1,   col: '#3dffc5', cost: 4,   at: .2, keep: 330,
               quirk: 'Heals every alien near it. Kill it first.'},
  titan:      {name: 'TITAN',         hp: 3600, spd: 26,  r: 46, dmg: 40, rate: 2,   col: '#ff2a4a', boss: 1, at: 1,
               quirk: 'Boss with 3 phases.'},
};
// Level at which each alien type starts appearing
const ALIEN_UNLOCK = {stinger: 1, drone: 2, splitter: 3, juggernaut: 4, medic: 5, cloaker: 6};
const FLEE_HP = .35, FLEE_CHANCE = .4, RETURN_DELAY = [6, 10];

// ---------- Levels & difficulty ----------
// Levels 1-2 are gentle, then each level multiplies difficulty by 1.5.
// The multiplier is split between alien HP, damage and numbers so the total threat grows x1.5.
const DIFF_STEP = 1.5;
const levelDiff = lvl => lvl <= 1 ? 1 : lvl === 2 ? 1.15 : 1.15 * DIFF_STEP ** (lvl - 2);
const endlessDiff = wave => DIFF_STEP ** (wave / 4);
const DIFF_SPLIT = {hp: .55, dmg: .2, count: .25};
const levelWaves = lvl => 3 + (lvl >= 3 ? 1 : 0) + (lvl >= 6 ? 1 : 0);
const isBossLevel = lvl => lvl % 5 === 0;
const ON_SCREEN_CAP = squad => 3 + 3 * squad;   // max aliens alive at once
const HUNTERS = {min: 2, max: 4};                // aliens that focus your own ship

// ---------- Alien tactics (re-rolled every 2-3 alien kills) ----------
const TACTICS = {
  weakest: 'Aliens are targeting your weakest ships',
  reach:   'Aliens are hunting your long-range ships',
  damaged: 'Aliens are finishing off damaged ships',
  nearest: 'Aliens are swarming the closest targets',
  threat:  'Aliens are focusing your heaviest hitters',
};

// ---------- Power-ups (only your own ship collects them) ----------
const POWERUPS = {
  repair: {w: 30, col: '#5cff8a', glyph: '+',  name: 'Repair'},
  squad:  {w: 12, col: '#3dffc5', glyph: '✚', name: 'Squad heal'},
  spread: {w: 14, col: '#ffd23c', glyph: '≋',  name: 'Spread shot', dur: 8},
  pierce: {w: 12, col: '#9db4ff', glyph: '➤', name: 'Piercing rounds', dur: 8},
  dmg:    {w: 12, col: '#ff4d6d', glyph: '×2', name: 'Double damage', dur: 6},
  shield: {w: 10, col: '#38e8ff', glyph: '◎', name: 'Shield charge'},
  magnet: {w: 8,  col: '#b6ff5c', glyph: 'U',  name: 'Tech magnet', dur: 8},
  nuke:   {w: 2,  col: '#ffffff', glyph: '☢', name: 'Nuke'},
};
const PU_DROP_CHANCE = .1, PU_FLOAT_EVERY = [14, 22];
