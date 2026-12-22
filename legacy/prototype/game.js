// ============================================================
// Game simulation: squad, aliens, weapons, supers, tactics.
// Talks to the UI through: profile, onWaveCleared(), onLevelEnd().
// ============================================================

// ---------- Audio (procedural, no files) ----------
let AC = null, MG = null, NB = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume().catch(() => {}); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    MG = AC.createGain(); MG.gain.value = .28; MG.connect(AC.destination);
    const len = AC.sampleRate * 1.5; NB = AC.createBuffer(1, len, AC.sampleRate);
    const ch = NB.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function tone(f, d, type, v, f2, delay = 0) {
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(MG); o.start(t); o.stop(t + d + .02);
}
function noise(d, v, fq) {
  const t = AC.currentTime, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NB; f.type = 'lowpass'; f.frequency.setValueAtTime(fq, t); f.frequency.exponentialRampToValueAtTime(60, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f); f.connect(g); g.connect(MG); s.start(t); s.stop(t + d);
}
const SFX_GAP = {shoot: .06, shotgun: .08, flame: .09, snipe: .1, missile: .1, zap: .08, boom: .05, pop: .04, tech: .05, eshot: .1, hurt: .12, big: .2, charge: .15, laser: .1, dash: .1};
const lastSfx = {};
function sfx(k) {
  if (!AC || (typeof profile !== 'undefined' && profile.settings.mute)) return;
  const n = AC.currentTime; if (n - (lastSfx[k] || 0) < (SFX_GAP[k] || 0)) return; lastSfx[k] = n;
  try {
    switch (k) {
      case 'shoot': tone(1100, .05, 'square', .025, 600); break;
      case 'shotgun': noise(.14, .16, 3200); break;
      case 'flame': noise(.1, .06, 1800); break;
      case 'snipe': tone(2200, .18, 'sawtooth', .05, 180); break;
      case 'missile': noise(.2, .08, 2500); tone(300, .2, 'triangle', .04, 900); break;
      case 'zap': tone(1500, .1, 'sawtooth', .04, 2600); noise(.05, .05, 6000); break;
      case 'eshot': tone(420, .1, 'triangle', .04, 250); break;
      case 'pop': tone(260, .07, 'square', .05, 90); noise(.08, .08, 1200); break;
      case 'boom': noise(.45, .5, 1400); tone(110, .35, 'sine', .35, 35); break;
      case 'big': noise(1.3, .9, 900); tone(70, 1, 'sine', .6, 25); break;
      case 'hurt': tone(220, .15, 'sawtooth', .08, 90); break;
      case 'tech': [1200, 1600, 2200].forEach((f, i) => tone(f, .08, 'triangle', .07, 0, i * .05)); break;
      case 'pu': [660, 880, 1320].forEach((f, i) => tone(f, .1, 'square', .05, 0, i * .05)); break;
      case 'charge': tone(200, .8, 'sawtooth', .04, 1400); break;
      case 'laser': noise(.25, .2, 5000); tone(1800, .25, 'sawtooth', .06, 400); break;
      case 'dash': tone(900, .2, 'sawtooth', .05, 150); break;
      case 'shield': tone(500, .3, 'sine', .12, 1000); break;
      case 'super': tone(300, .3, 'sawtooth', .08, 1200); noise(.3, .12, 3000); break;
      case 'heat': tone(180, .3, 'square', .07, 90); break;
      case 'swap': [400, 600, 800].forEach((f, i) => tone(f, .08, 'triangle', .1, 0, i * .04)); break;
      case 'alarm': for (let i = 0; i < 3; i++) tone(520, .18, 'square', .07, 260, i * .25); break;
      case 'clear': [392, 523, 659, 784].forEach((f, i) => tone(f, .18, 'triangle', .12, 0, i * .08)); break;
      case 'deny': tone(160, .12, 'square', .06, 120); break;
    }
  } catch (e) {}
}

// ---------- State ----------
let S = null;
const motionScale = () => (typeof profile !== 'undefined' && profile.settings.shake === false) ? 0 : 1;
function shake(v) { S.shake = Math.min(22, S.shake + v * motionScale()); }
function burst(x, y, col, n, sp) {
  for (let i = 0; i < n; i++) {
    if (S.fx.length > 900) break;
    const a = rnd(0, TAU), v = rnd(.2, 1) * sp;
    S.fx.push({k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.3, .8), max: .8, s: rnd(1.5, 3.5), col});
  }
}
const spark = (x, y, col) => burst(x, y, col, 2, 90);
function text(x, y, str, col, size = 15) { S.fx.push({k: 't', x, y, str, col, size, life: 1, max: 1}); }
function banner(str, col = '#e8f4ff') { S.banner = {str, col, t: 1.8}; }
function explodeFx(x, y, r, col) {
  S.fx.push({k: 'ring', x, y, r0: r * .2, r1: r, life: .35, max: .35, col});
  S.fx.push({k: 'flash', x, y, r, life: .12, max: .12});
  burst(x, y, col, Math.min(40, 8 + r / 3 | 0), r * 3.2); burst(x, y, '#ffffff', 5, r * 2);
  shake(r / 16); sfx(r > 100 ? 'big' : 'boom');
}

// ---------- Helpers ----------
const alive = a => a && !a.dead;
const visible = e => e.type !== 'cloaker' || e.reveal > 0;
const alienValid = e => e && !e.dead && !e.fleeing && visible(e);
const liveShips = () => S.ships.filter(s => !s.dead);
function nearestOf(list, x, y) { let b = null, bd = 1e9; for (const o of list) { const q = dist(x, y, o.x, o.y); if (q < bd) { bd = q; b = o; } } return b; }
function nearestAlien(x, y, maxD = 1e9) { let b = null, bd = maxD; for (const e of S.enemies) { if (!alienValid(e)) continue; const q = dist(x, y, e.x, e.y); if (q < bd) { bd = q; b = e; } } return b; }
function aliensNear(x, y, r) { let n = 0; for (const e of S.enemies) if (alienValid(e) && dist(x, y, e.x, e.y) < r) n++; return n; }
function alienCentroid(skip, noMedics) {
  let x = 0, y = 0, n = 0;
  for (const e of S.enemies) if (!e.dead && e !== skip && !e.fleeing && !(noMedics && e.type === 'medic')) { x += e.x; y += e.y; n++; }
  return n ? {x: x / n, y: y / n} : null;
}
function segDist(px, py, b) {
  const dx = Math.cos(b.ang), dy = Math.sin(b.ang), t = clamp((px - b.x) * dx + (py - b.y) * dy, 0, b.len);
  return dist(px, py, b.x + dx * t, b.y + dy * t);
}
const shieldBlocks = (e, fx, fy) => e.type === 'juggernaut' && Math.abs(angDiff(e.ang, Math.atan2(fy - e.y, fx - e.x))) < 1.05;

// ---------- Run setup ----------
function makeShip(id, tier, hpFrac, eq) {
  const d = SHIPS[id], max = Math.round(d.hp * TIER_HP[tier]);
  return {id, d, tier, max, hp: Math.max(1, Math.round(max * hpFrac)), x: W / 2, y: H - 150, tx: W / 2, ty: H - 150, vx: 0, vy: 0,
    ang: -Math.PI / 2, r: d.r * TIER_SIZE[tier], cd: 0, heat: 0, over: 0, shieldT: 0, shieldCd: 0,
    sup: eq.map(k => ({k, cd: SUPERS[k].cd * .35})), buff: {}, dead: false, flash: 0, dmgWin: 0, tgt: null, rt: 0,
    protect: 0, strafe: rnd(0, TAU), dash: null, drones: 0, droneCd: 0, invuln: 0};
}
function startRun(mode, level, squad) {
  S = {mode, level, wave: 0, waves: mode === 'level' ? levelWaves(level) : Infinity,
    ships: [], enemies: [], bullets: [], ebullets: [], beams: [], zones: [], shells: [], strikes: [], drops: [], fx: [],
    spawnQ: [], returning: [], t: 0, wt: 0, phase: 'wave', shake: 0, hitstop: 0, banner: null, tacticMsg: null,
    player: null, firing: false, keyVec: {x: 0, y: 0}, kills: 0, killsSinceEval: 0, evalAt: 2, tactic: 'nearest',
    hunters: HUNTERS.min, killLog: [], expRun: 0, atRun: 0, lost: 0, playerDowns: 0, protectCd: 0, swapCd: 0,
    takeover: 0, pbuff: {}, alienSlow: 0, alienStun: 0, paused: false, puTimer: rnd(...PU_FLOAT_EVERY), streak: 0,
    mul: {hp: 1, dmg: 1}, waveStart: 0, par: 30, waveKills: 0};
  squad.forEach((q, i) => {
    const s = makeShip(q.id, q.tier, q.hpFrac, q.eq);
    const side = i % 2 ? 1 : -1, k = Math.ceil(i / 2);
    s.x = s.tx = W / 2 + side * k * 70; s.y = s.ty = H - 140 + k * 30;
    S.ships.push(s);
  });
  S.player = S.ships[0];
  startWave();
}
function startWave() {
  const n = S.wave, lvlEq = S.mode === 'level' ? S.level : 1 + Math.floor(n / 3);
  const D = S.mode === 'level' ? levelDiff(S.level) : endlessDiff(n);
  S.mul = {hp: D ** DIFF_SPLIT.hp, dmg: D ** DIFF_SPLIT.dmg};
  const w = S.mode === 'level' ? n : Math.min(n, 8), squad = liveShips().length;
  let budget = (5 + 2.5 * w + 1.5 * lvlEq) * D ** DIFF_SPLIT.count * (.6 + .25 * squad);
  const types = Object.keys(ALIEN_UNLOCK).filter(k => ALIEN_UNLOCK[k] <= lvlEq);
  const newest = types.reduce((a, k) => ALIEN_UNLOCK[k] > ALIEN_UNLOCK[a] ? k : a, types[0]);
  const list = [];
  if (S.mode === 'level' && ALIEN_UNLOCK[newest] === S.level && n === 0) { list.push(newest); budget -= ALIENS[newest].cost; }
  const boss = S.mode === 'level' ? isBossLevel(S.level) && n === S.waves - 1 : (n + 1) % 10 === 0;
  if (boss) { list.push('titan'); budget *= .5; }
  const maxMedics = 1 + Math.floor(lvlEq / 6);
  while (budget > 0) {
    const ok = types.filter(k => k !== 'medic' || list.filter(x => x === 'medic').length < maxMedics);
    const wts = ok.map(k => (k === 'stinger' ? 2.5 : 1) + (k === newest ? 1.5 : 0));
    let r = Math.random() * wts.reduce((a, b) => a + b, 0), k = ok[0];
    for (let i = 0; i < ok.length; i++) { r -= wts[i]; if (r <= 0) { k = ok[i]; break; } }
    list.push(k); budget -= ALIENS[k].cost;
  }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
  const gap = clamp(14 / list.length, .35, 1.1); let t = 1;
  S.spawnQ = list.map(type => { const o = {type, at: type === 'titan' ? 2.5 : t}; if (type !== 'titan') t += gap * rnd(.5, 1.5); return o; }).sort((a, b) => a.at - b.at);
  S.wt = 0; S.waveStart = S.t; S.par = 12 + list.length * 2.2; S.waveKills = 0; S.phase = 'wave';
  banner(S.mode === 'level' ? 'WAVE ' + (n + 1) + ' / ' + S.waves : 'WAVE ' + (n + 1), '#38e8ff'); sfx('alarm');
}
function spawnAlien(type, x, y, o = {}) {
  const d = ALIENS[type], max = d.hp * S.mul.hp;
  const e = {type, d, x: x ?? rnd(30, W - 30), y: y ?? HUD - 20, vx: 0, vy: 0, hp: max * (o.hpFrac ?? 1), max, r: d.r,
    ang: Math.PI / 2, cd: rnd(.6, 1.6), flash: 0, tgt: null, hunter: false, fleeChecked: !!o.returned, fleeing: false,
    dashT: 0, dashCd: rnd(1, 3), tele: 0, charge: 0, reveal: 0, summon: 6, phase: 1, ring: 3, sweep: 6, chargeCd: 5,
    chargeT: 0, teleC: 0, dead: false, wob: rnd(0, TAU), lunge: 0, beam: null, returned: !!o.returned};
  if (d.boss) { e.x = W / 2; e.y = HUD - 50; banner('TITAN INBOUND', '#ff2a4a'); sfx('alarm'); shake(10); }
  S.enemies.push(e); assignOne(e); return e;
}

// ---------- Earnings ----------
function addExp(n) { if (n <= 0) return; profile.exp += n; S.expRun += n; S.expPop = {str: '+' + n + ' EXP', t: 1.2}; }
function addAT(n) { profile.at += n; S.atRun += n; }

// ---------- Ships ----------
function shot(x, y, a, spd, dmg, pierce, col, life, kind, o = {}) {
  S.bullets.push({x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, dmg, pierce, col, life, max: life, kind,
    home: o.home || null, homeRate: o.homeRate || 0, aoe: o.aoe || 0, hit: null, r: kind === 'flame' ? 4 : kind === 'missile' ? 5 : 3});
}
function chain(x, y, first, dmg, n, col, range) {
  let cur = first, dm = dmg; const hit = new Set([first]), pts = [[x, y], [first.x, first.y]];
  hurtAlien(first, dm, x, y);
  for (let i = 1; i < n; i++) {
    let nx = null, nd = range;
    for (const o of S.enemies) { if (!alienValid(o) || hit.has(o)) continue; const q = dist(cur.x, cur.y, o.x, o.y); if (q < nd) { nd = q; nx = o; } }
    if (!nx) break;
    hit.add(nx); dm *= .85; pts.push([nx.x, nx.y]); hurtAlien(nx, dm, cur.x, cur.y); cur = nx;
  }
  S.fx.push({k: 'bolt', pts, life: .15, max: .15, col});
}
function fireWeapon(s, tgt) {
  const d = s.d, isP = s === S.player, pb = isP ? S.pbuff : {};
  const dmg = d.dmg * TIER_DMG[s.tier] * (pb.dmg > 0 ? 2 : 1), xp = pb.pierce > 0 ? 3 : 0;
  const nx = Math.cos(s.ang), ny = Math.sin(s.ang), mx = s.x + nx * s.r, my = s.y + ny * s.r;
  burst(mx, my, d.col, 2, 70);
  if (d.weapon === 'arc') {
    const first = tgt && dist(s.x, s.y, tgt.x, tgt.y) < d.range + tgt.r ? tgt : nearestAlien(mx, my, d.range);
    if (first) chain(mx, my, first, dmg, d.chain + (s.tier >= 2 ? 1 : 0) + (pb.spread > 0 ? 2 : 0), d.col, 130);
    else S.fx.push({k: 'bolt', pts: [[mx, my], [mx + nx * 60, my + ny * 60]], life: .1, max: .1, col: d.col});
    sfx('zap'); return;
  }
  for (const off of pb.spread > 0 ? [0, -.22, .22] : [0]) {
    const a = s.ang + off;
    if (d.weapon === 'pulse') {
      let aa = a;
      if (tgt && !off) { // aim assist: lead the target
        const tt = dist(mx, my, tgt.x, tgt.y) / 760, want = Math.atan2(tgt.y + tgt.vy * tt - my, tgt.x + tgt.vx * tt - mx);
        if (Math.abs(angDiff(a, want)) < .5) aa = want;
      }
      shot(mx, my, aa, 760, dmg, 1 + xp, d.col, .55, 'pulse', {home: off ? null : tgt, homeRate: 3}); sfx('shoot');
    } else if (d.weapon === 'shotgun') { for (let i = 0; i < d.pellets + s.tier; i++) shot(mx, my, a + rnd(-.26, .26), rnd(500, 580), dmg, 1 + xp, d.col, .4, 'pellet'); sfx('shotgun'); }
    else if (d.weapon === 'flame') { for (let i = 0; i < 2; i++) shot(mx, my, a + rnd(-.32, .32), rnd(380, 470), dmg, 2 + xp, d.col, .5, 'flame'); sfx('flame'); }
    else if (d.weapon === 'rail') { shot(mx, my, a, 1700, dmg, 4 + s.tier + xp, d.col, .45, 'rail'); sfx('snipe'); if (isP) shake(1.5); }
    else if (d.weapon === 'missile') { for (const sd of [-1, 1]) shot(s.x - ny * 8 * sd, s.y + nx * 8 * sd, a + sd * .35, 360, dmg, 1, d.col, 1.6, 'missile', {home: tgt, homeRate: 4.5, aoe: 32}); sfx('missile'); }
  }
}
function raiseShield(s) {
  if (s.shieldCd > 0 || s.dead) return false;
  s.shieldT = SHIELD.dur; s.shieldCd = SHIELD.cd; sfx('shield'); return true;
}
function playerTarget(s) { return nearestAlien(s.x, s.y, s.d.range * 1.2); }
function aiTarget(s) {
  const P = alive(S.player) ? S.player : null;
  if (s.protect > 0 && P) {
    const att = S.enemies.filter(e => alienValid(e) && e.tgt === P);
    return att.length ? nearestOf(att, s.x, s.y) : nearestAlien(P.x, P.y, 400);
  }
  const att = S.enemies.filter(e => alienValid(e) && e.tgt === s);
  if (att.length) return nearestOf(att, s.x, s.y);
  const medic = S.enemies.find(e => alienValid(e) && e.type === 'medic' && dist(s.x, s.y, e.x, e.y) < s.d.range * 1.3);
  return medic || nearestAlien(s.x, s.y);
}
function updShip(s, dt) {
  if (s.dead) return;
  const isP = s === S.player;
  s.flash -= dt; s.cd -= dt; s.shieldT -= dt; s.shieldCd -= dt; s.invuln -= dt; s.protect -= dt; s.rt -= dt;
  s.dmgWin *= Math.pow(.35, dt);
  for (const k in s.buff) { s.buff[k] -= dt; if (s.buff[k] <= 0) delete s.buff[k]; }
  for (const q of s.sup) q.cd -= dt;
  if (s.over > 0) { s.over -= dt; if (s.over <= 0) s.heat = 0; }
  else if (!(isP && S.firing)) s.heat = Math.max(0, s.heat - .45 * dt);
  if (s.drones > 0) {
    s.drones -= dt; s.droneCd -= dt;
    const e = s.droneCd <= 0 && nearestAlien(s.x, s.y, 330);
    if (e) {
      for (const k of [0, 1]) { const a = S.t * 3 + k * Math.PI, dx = s.x + Math.cos(a) * 38, dy = s.y + Math.sin(a) * 38; shot(dx, dy, Math.atan2(e.y - dy, e.x - dx), 700, 7 * TIER_DMG[s.tier], 1, '#ffd23c', .6, 'pulse'); }
      s.droneCd = .3;
    }
  }
  if (s.dash) { updDash(s, dt); return; }
  if (s.rt <= 0 || !alienValid(s.tgt)) { s.tgt = isP ? playerTarget(s) : aiTarget(s); s.rt = isP ? .12 : .4; }
  const tgt = s.tgt;
  if (isP) movePlayer(s, dt); else moveAI(s, dt);
  if (tgt) { const want = Math.atan2(tgt.y - s.y, tgt.x - s.x); s.ang += clamp(angDiff(s.ang, want), -s.d.turn * dt, s.d.turn * dt); }
  else if (!isP && Math.hypot(s.vx, s.vy) > 20) s.ang += clamp(angDiff(s.ang, Math.atan2(s.vy, s.vx)), -4 * dt, 4 * dt);
  else s.ang += clamp(angDiff(s.ang, -Math.PI / 2), -4 * dt, 4 * dt);
  const rate = s.d.rate / (s.buff.overdrive ? 2 : 1);
  if (isP) {
    if (S.firing && s.cd <= 0 && s.over <= 0) {
      fireWeapon(s, tgt); s.cd = rate;
      if (profile.settings.overheat) {
        s.heat += s.d.heat;
        if (s.heat >= 1) { s.heat = 1; s.over = HEAT_LOCK; sfx('heat'); text(s.x, s.y - 30, 'OVERHEAT', '#ff4d6d'); }
      }
    }
  } else if (tgt && s.cd <= 0) {
    const dd = dist(s.x, s.y, tgt.x, tgt.y);
    if (dd < s.d.range + tgt.r && Math.abs(angDiff(s.ang, Math.atan2(tgt.y - s.y, tgt.x - s.x))) < .35) { fireWeapon(s, tgt); s.cd = rate * rnd(1, 1.25); }
  }
  if (!isP) {
    if (s.dmgWin > s.max * .22) raiseShield(s);
    for (const q of s.sup) if (q.cd <= 0 && aiWantsSuper(s, q.k)) useSuper(s, q);
  }
}
function movePlayer(s, dt) {
  const kv = S.keyVec;
  if (kv.x || kv.y) { s.tx = s.x + kv.x * 60; s.ty = s.y + kv.y * 60; }
  s.tx = clamp(s.tx, 18, W - 18); s.ty = clamp(s.ty, HUD + 18, H - 18);
  const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), m = Math.min(d, s.d.spd * 1.6 * dt);
  if (d > 1) { s.vx = dx / d * m / dt; s.vy = dy / d * m / dt; s.x += dx / d * m; s.y += dy / d * m; } else s.vx = s.vy = 0;
}
function moveAI(s, dt) {
  const P = alive(S.player) ? S.player : null, tgt = s.tgt;
  const maxTier = Math.max(...liveShips().map(x => x.tier));
  const scared = P && s.tier < maxTier && s.hp / s.max < .55;
  let gx = s.x, gy = s.y;
  if (scared) { // take cover behind the strongest ally, away from the alien pack
    const big = liveShips().filter(x => x !== s).sort((a, b) => b.tier - a.tier || b.hp - a.hp)[0] || P;
    const c = alienCentroid() || {x: big.x, y: 0}, dx = big.x - c.x, dy = big.y - c.y, l = Math.hypot(dx, dy) || 1;
    gx = big.x + dx / l * (big.r + s.r + 30); gy = big.y + dy / l * (big.r + s.r + 30);
  } else if (tgt && tgt.type === 'juggernaut') { // flank: get beside or behind its shield
    const pref = Math.min(s.d.range * .7, 220), sideSign = angDiff(tgt.ang, Math.atan2(s.y - tgt.y, s.x - tgt.x)) > 0 ? 1 : -1;
    const a = tgt.ang + sideSign * 1.9;
    gx = tgt.x + Math.cos(a) * pref; gy = tgt.y + Math.sin(a) * pref;
  } else if (tgt) {
    const pref = s.d.range * .7, dx = s.x - tgt.x, dy = s.y - tgt.y, l = Math.hypot(dx, dy) || 1, side = Math.sin(S.t * .8 + s.strafe) * 70;
    gx = tgt.x + dx / l * pref - dy / l * side; gy = tgt.y + dy / l * pref + dx / l * side;
  } else if (P) { gx = P.x + Math.cos(s.strafe) * 80; gy = P.y + 40 + Math.sin(s.strafe) * 30; }
  if (P && !scared) { const l = dist(gx, gy, P.x, P.y); if (l > 260) { gx = P.x + (gx - P.x) / l * 260; gy = P.y + (gy - P.y) / l * 260; } }
  for (const e of S.enemies) if (e.windup > 0 && dist(s.x, s.y, e.x, e.y) < e.d.slam + e.r + s.r + 25) { // back off from a winding-up slam
    const l = dist(s.x, s.y, e.x, e.y) || 1; gx = s.x + (s.x - e.x) / l * 120; gy = s.y + (s.y - e.y) / l * 120;
  }
  for (const b of S.beams) if (!b.friendly && b.phase === 'charge' && segDist(s.x, s.y, b) < s.r + 30) {
    const nx = -Math.sin(b.ang), ny = Math.cos(b.ang), side = (s.x - b.x) * nx + (s.y - b.y) * ny > 0 ? 1 : -1;
    gx = s.x + nx * side * 90; gy = s.y + ny * side * 90;
  }
  gx = clamp(gx, 20, W - 20); gy = clamp(gy, HUD + 20, H - 20);
  const dx = gx - s.x, dy = gy - s.y, d = Math.hypot(dx, dy), sp = s.d.spd * (d < 40 ? d / 40 : 1), k = Math.min(1, dt * 3.5);
  s.vx += ((d > 1 ? dx / d * sp : 0) - s.vx) * k; s.vy += ((d > 1 ? dy / d * sp : 0) - s.vy) * k;
  s.x += s.vx * dt; s.y += s.vy * dt;
}
function updDash(s, dt) {
  const D = s.dash;
  s.x = clamp(s.x + D.vx * dt, 18, W - 18); s.y = clamp(s.y + D.vy * dt, HUD + 18, H - 18); D.t -= dt;
  if (D.kind === 'ram') {
    for (const e of S.enemies) if (!e.dead && !D.hit.has(e) && dist(s.x, s.y, e.x, e.y) < s.r + e.r + 4) {
      D.hit.add(e); hurtAlien(e, D.dmg, s.x, s.y, true);
      const l = Math.hypot(D.vx, D.vy); e.x += D.vx / l * 40; e.y += D.vy / l * 40; shake(4); burst(e.x, e.y, s.d.col, 10, 200);
    }
  } else if (D.kind === 'phoenix') {
    D.trail -= dt;
    if (D.trail <= 0) { D.trail = .05; S.zones.push({x: s.x, y: s.y, r: 30, t: 3, max: 3, dps: 18 * TIER_DMG[s.tier], col: s.d.col, kind: 'fire'}); }
  }
  burst(s.x, s.y, s.d.col, 2, 60);
  if (D.t <= 0) s.dash = null;
}
function hurtShip(s, dmg) {
  if (!alive(s) || s.invuln > 0) return;
  if (s.shieldT > 0) { spark(s.x, s.y, '#38e8ff'); return; }
  if (s.buff.fortress) dmg *= .2;
  s.hp -= dmg; s.flash = .1; s.dmgWin += dmg;
  if (s === S.player) {
    sfx('hurt'); shake(3);
    if (S.protectCd <= 0) { S.protectCd = PROTECT.cd; for (const c of liveShips()) if (c !== s) { c.protect = PROTECT.dur; c.rt = 0; } }
  }
  if (s.hp <= 0) destroyShip(s);
}
function destroyShip(s) {
  s.dead = true; s.hp = 0; S.lost++;
  explodeFx(s.x, s.y, 70, s.d.col); burst(s.x, s.y, '#ffd23c', 30, 260); shake(10);
  text(s.x, s.y - 24, s.d.name.toUpperCase() + ' DOWN', '#ff4d6d');
  if (s === S.player) { S.playerDowns++; S.takeover = 1; S.firing = false; banner('SHIP DOWN · TRANSFERRING CONTROL', '#ff4d6d'); }
  for (const e of S.enemies) if (e.tgt === s) assignOne(e);
}
function setPlayer(s) {
  S.player = s; s.tx = s.x; s.ty = s.y; s.rt = 0; sfx('swap');
  burst(s.x, s.y, '#ffffff', 16, 160); reassignAll();
}
function swapTo(s) {
  if (!S || S.phase !== 'wave' || !alive(s) || s === S.player) return;
  if (S.swapCd > 0 || S.takeover > 0) { sfx('deny'); return; }
  S.swapCd = SWAP_CD; setPlayer(s); text(s.x, s.y - 28, 'CONTROL', '#ffffff');
}

// ---------- Supers ----------
function aiWantsSuper(s, k) {
  const n = aliensNear(s.x, s.y, 260), boss = S.enemies.some(e => e.d.boss && !e.dead && dist(s.x, s.y, e.x, e.y) < 420);
  if (k === 'fortress' || k === 'phoenix') return s.dmgWin > s.max * .15 || n >= 4;
  if (k === 'ram') return s.tgt && dist(s.x, s.y, s.tgt.x, s.tgt.y) < 240;
  return n >= 3 || boss;
}
function densest() {
  let b = null, bn = 0;
  for (const e of S.enemies) { if (!alienValid(e)) continue; const n = aliensNear(e.x, e.y, 120) + (e.d.boss ? 5 : 0); if (n > bn) { bn = n; b = e; } }
  return b;
}
function useSuper(s, q) {
  const sp = SUPERS[q.k], col = s.d.col, TD = TIER_DMG[s.tier], a = s.ang, nx = Math.cos(a), ny = Math.sin(a);
  q.cd = sp.cd; sfx('super');
  text(s.x, s.y - s.r - 18, sp.name.toUpperCase(), col, 14);
  S.fx.push({k: 'ring', x: s.x, y: s.y, r0: 10, r1: 70, life: .4, max: .4, col});
  switch (q.k) {
    case 'overdrive': s.buff.overdrive = 4; break;
    case 'seeker': for (let i = 0; i < 12; i++) shot(s.x, s.y, a + (i - 5.5) * .2, 520, 14 * TD, 1, col, 1.6, 'pulse', {home: nearestAlien(s.x, s.y), homeRate: 6}); break;
    case 'lance': { const e = densest() || s.tgt; if (e) S.strikes.push({x: e.x, y: e.y, t: .9, T: .9, r: 140, dmg: 220 * TD}); break; }
    case 'ram': s.dash = {kind: 'ram', t: .45, vx: nx * 720, vy: ny * 720, hit: new Set(), dmg: 70 * TD}; s.invuln = .5; sfx('dash'); break;
    case 'shockwave':
      for (const e of S.enemies) if (!e.dead && dist(s.x, s.y, e.x, e.y) < 160) { const l = dist(s.x, s.y, e.x, e.y) || 1, push = e.d.boss ? 10 : 80; e.x += (e.x - s.x) / l * push; e.y += (e.y - s.y) / l * push; }
      blastA(s.x, s.y, 160, 45 * TD, col); break;
    case 'fortress': s.buff.fortress = 5; s.buff.taunt = 5; break;
    case 'napalm': for (let i = -2; i <= 2; i++) S.zones.push({x: s.x + nx * 170 - ny * i * 58, y: s.y + ny * 170 + nx * i * 58, r: 42, t: 4, max: 4, dps: 24 * TD, col, kind: 'fire'}); break;
    case 'nova': for (let i = 0; i < 36; i++) shot(s.x, s.y, i / 36 * TAU, 420, 9 * TD, 3, col, .7, 'flame'); break;
    case 'phoenix': s.dash = {kind: 'phoenix', t: .6, vx: nx * 650, vy: ny * 650, trail: 0}; s.invuln = .7; sfx('dash'); break;
    case 'megabeam': S.beams.push({friendly: true, owner: s, x: s.x, y: s.y, ang: a, len: 900, w: 16, phase: 'fire', t: 1.2, dps: 150 * TD, col}); break;
    case 'trirail': for (const o of [-.12, 0, .12]) shot(s.x + nx * s.r, s.y + ny * s.r, a + o, 1700, 95 * TD, 8, col, .5, 'rail'); shake(4); break;
    case 'timeslow': S.alienSlow = 5; banner('STASIS FIELD', col); break;
    case 'swarm': for (let i = 0; i < 16; i++) shot(s.x, s.y, a + (i - 7.5) * .17, 340, 16 * TD, 1, col, 2, 'missile', {home: null, homeRate: 5, aoe: 30}); break;
    case 'cluster': { const e = densest() || s.tgt; if (e) S.shells.push({sx: s.x, sy: s.y, tx: e.x, ty: e.y, t: 0, T: .6, r: 95, dmg: 75 * TD, col, h: 90, cluster: 6}); break; }
    case 'dronewing': s.drones = 10; break;
    case 'emp': S.alienStun = 3; S.fx.push({k: 'ring', x: s.x, y: s.y, r0: 20, r1: 700, life: .6, max: .6, col}); banner('EMP · ALIENS STUNNED', col); shake(6); break;
    case 'storm': S.zones.push({follow: s, x: s.x, y: s.y, r: 125, t: 5, max: 5, dps: 32 * TD, col, kind: 'storm'}); break;
    case 'overcharge': { const e = nearestAlien(s.x, s.y, 400); if (e) chain(s.x, s.y, e, 48 * TD, 12, col, 180); break; }
  }
}
function playerSuper(i) {
  const P = S && S.player;
  if (!S || S.phase !== 'wave' || !alive(P)) return;
  const q = P.sup[i]; if (!q) { sfx('deny'); return; }
  if (q.cd > 0) { sfx('deny'); return; }
  useSuper(P, q);
}
function playerShield() { if (S && S.phase === 'wave' && alive(S.player) && !raiseShield(S.player)) sfx('deny'); }

// ---------- Aliens ----------
function spore(e, a, spd, dmg, col) { S.ebullets.push({x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, life: 3.5, r: 5, col: col || e.d.col}); }
function bigAlienNear(e) {
  let b = null, bd = 300;
  for (const o of S.enemies) if (!o.dead && o !== e && (o.type === 'juggernaut' || o.type === 'medic' || o.d.boss)) { const q = dist(e.x, e.y, o.x, o.y); if (q < bd) { bd = q; b = o; } }
  return b;
}
function hurtAlien(e, dmg, fx, fy, aoe) {
  if (!e || e.dead) return;
  if (fx !== undefined && shieldBlocks(e, fx, fy)) { if (!aoe) { spark(e.x + Math.cos(e.ang) * e.r * 1.5, e.y + Math.sin(e.ang) * e.r * 1.5, e.d.col); return; } dmg *= .5; }
  e.hp -= dmg; e.flash = .06;
  if (e.type === 'cloaker') e.reveal = 1.2;
  if (e.d.flee && !e.fleeChecked && e.hp > 0 && e.hp < e.max * FLEE_HP) {
    e.fleeChecked = true;
    if (Math.random() < FLEE_CHANCE) { e.fleeing = true; e.hunter = false; text(e.x, e.y - 20, 'ESCAPING!', '#ffd23c', 13); }
  }
  if (e.hp <= 0) killAlien(e);
}
function killAlien(e) {
  if (e.dead) return;
  e.dead = true; S.kills++; S.waveKills++;
  const d = e.d;
  burst(e.x, e.y, d.col, d.boss ? 90 : 14, d.boss ? 340 : 170);
  explodeFx(e.x, e.y, d.boss ? 180 : e.r * 2.6, d.col);
  if (d.boss) { S.hitstop = .14; shake(22); banner('TITAN DESTROYED', '#ffd23c'); for (let i = 0; i < 12; i++) S.drops.push({k: 'at', x: e.x + rnd(-60, 60), y: e.y + rnd(-60, 60), t: 14}); }
  else sfx('pop');
  if (e.type === 'splitter') for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; spawnAlien('spawn', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14); }
  if (!d.boss && Math.random() < d.at) S.drops.push({k: 'at', x: e.x, y: e.y, t: 12});
  if (!d.boss && Math.random() < PU_DROP_CHANCE * (d.cost >= 4 ? 2 : 1)) S.drops.push({k: 'pu', type: rollPU(), x: e.x, y: e.y, t: 12});
  if (++S.streak >= 5) { S.streak = 0; addExp(EXP_PER_5_KILLS); }
  S.killLog.push(S.t);
  if (++S.killsSinceEval >= S.evalAt) { S.killsSinceEval = 0; S.evalAt = 2 + (Math.random() < .5 ? 1 : 0); evaluateTactics(); }
}
function updTitan(e, dt, t) {
  const d = e.d, dm = S.mul.dmg, f = e.hp / e.max, ph = f < .33 ? 3 : f < .66 ? 2 : 1;
  if (ph !== e.phase) { e.phase = ph; banner('TITAN PHASE ' + ph, '#ff2a4a'); sfx('alarm'); shake(12); burst(e.x, e.y, d.col, 40, 300); }
  if (e.chargeT > 0) {
    e.chargeT -= dt; e.x += e.vx * dt; e.y += e.vy * dt;
    for (const s of liveShips()) if (!e.chargeHit.has(s) && dist(s.x, s.y, e.x, e.y) < e.r + s.r) { e.chargeHit.add(s); hurtShip(s, 45 * dm); shake(8); }
  } else if (e.teleC > 0) {
    e.teleC -= dt; e.charge = 1 - e.teleC / .8;
    if (e.teleC <= 0) { const a = Math.atan2(t.y - e.y, t.x - e.x); e.vx = Math.cos(a) * 380; e.vy = Math.sin(a) * 380; e.chargeT = .7; e.chargeHit = new Set(); e.charge = 0; sfx('dash'); }
  } else {
    const gx = clamp(t.x, 80, W - 80), gy = ph === 3 ? clamp(t.y - 140, HUD + 60, H - 200) : HUD + 150 + Math.sin(S.t * .5) * 40;
    const dx = gx - e.x, dy = gy - e.y, l = Math.hypot(dx, dy), sp = d.spd * (ph === 3 ? 2 : 1) * (S.alienSlow > 0 ? .5 : 1);
    if (l > 4) { e.vx = dx / l * sp; e.vy = dy / l * sp; e.x += e.vx * dt; e.y += e.vy * dt; } else e.vx = e.vy = 0;
  }
  e.ang += clamp(angDiff(e.ang, Math.atan2(t.y - e.y, t.x - e.x)), -1.5 * dt, 1.5 * dt);
  e.ring -= dt;
  if (e.ring <= 0) { e.ring = [3.2, 2.6, 2][ph - 1]; const off = S.t; for (let i = 0; i < 14; i++) spore(e, i / 14 * TAU + off, 170, 12 * dm); sfx('eshot'); }
  e.summon -= dt;
  if (e.summon <= 0) { e.summon = 8; for (let i = 0; i < 3; i++) spawnAlien('stinger', e.x + rnd(-60, 60), e.y + rnd(20, 50)); }
  if (ph >= 2) {
    e.sweep -= dt;
    if (e.sweep <= 0 && !e.beam) {
      e.sweep = 7;
      e.beam = {owner: e, friendly: false, x: e.x, y: e.y, ang: Math.atan2(t.y - e.y, t.x - e.x) - .5, sweepRate: .6, len: 900, w: 12, phase: 'charge', t: 1, lock: 1, fire: 1.6, dmg: 30 * dm, hit: new Set(), col: d.col};
      S.beams.push(e.beam); sfx('charge');
    }
  }
  if (ph === 3) { e.chargeCd -= dt; if (e.chargeCd <= 0 && e.chargeT <= 0 && e.teleC <= 0) { e.chargeCd = 6; e.teleC = .8; text(e.x, e.y - e.r - 20, '!!', '#ff2a4a', 22); } }
  if (e.cd <= 0 && dist(e.x, e.y, t.x, t.y) < e.r + t.r + 30) {
    e.cd = d.rate; const fx = e.x + Math.cos(e.ang) * e.r, fy = e.y + Math.sin(e.ang) * e.r;
    explodeFx(fx, fy, 90, d.col); blastS(fx, fy, 90, d.dmg * dm);
  }
}
// Escapees come back with a tougher escort, but only a type already unlocked at this level
function escortFor(type) {
  const lvlEq = S.mode === 'level' ? S.level : 1 + Math.floor(S.wave / 3), want = ALIENS[type].esc;
  if (want && ALIEN_UNLOCK[want] <= lvlEq) return want;
  const up = Object.keys(ALIEN_UNLOCK).filter(k => ALIEN_UNLOCK[k] <= lvlEq && ALIENS[k].cost > ALIENS[type].cost);
  return up.length ? pick(up) : type;
}
const MELEE = {stinger: 1, spawn: 1, juggernaut: 1, cloaker: 1};
const COWARDS = {stinger: 1, spawn: 1, splitter: 1, drone: 1, cloaker: 1};
function updAliens(dt) {
  const slow = S.alienSlow > 0 ? .5 : 1, dm = S.mul.dmg;
  for (const e of S.enemies) {
    if (e.dead) continue;
    const d = e.d; e.flash -= dt; e.reveal -= dt; e.wob += dt * 6; e.lunge = Math.max(0, e.lunge - dt);
    if (S.alienStun > 0) { e.vx *= .9; e.vy *= .9; e.x += e.vx * dt; e.y += e.vy * dt; if (Math.random() < dt * 4) spark(e.x + rnd(-e.r, e.r), e.y + rnd(-e.r, e.r), '#b47dff'); continue; }
    const edt = dt * slow;
    if (e.fleeing) {
      e.vx *= .9; e.vy = -d.spd * 1.7; e.x += e.vx * edt; e.y += e.vy * edt; e.ang = -Math.PI / 2;
      if (e.y < HUD - 60) {
        e.dead = true;
        S.returning.push({type: e.type, at: S.wt + rnd(...RETURN_DELAY), esc: escortFor(e.type)});
        text(e.x, HUD + 20, 'ESCAPED · WILL RETURN', '#ffd23c', 13);
      }
      continue;
    }
    if (e.type === 'cloaker') for (const s of S.ships) if (!s.dead && dist(s.x, s.y, e.x, e.y) < 140) e.reveal = Math.max(e.reveal, .3);
    const taunter = S.ships.find(s => !s.dead && s.buff.taunt > 0 && dist(s.x, s.y, e.x, e.y) < 240);
    if (taunter && !d.boss) e.tgt = taunter;
    if (!alive(e.tgt)) assignOne(e);
    const t = e.tgt; if (!t) continue;
    e.cd -= edt;
    if (d.boss) { updTitan(e, edt, t); continue; }
    let gx = t.x, gy = t.y, stopAt = d.keep || (e.r + t.r + 4);
    if (COWARDS[e.type] && e.hp < e.max * .5 && alive(S.player)) {
      const big = bigAlienNear(e);
      if (big) { const dx = big.x - S.player.x, dy = big.y - S.player.y, l = Math.hypot(dx, dy) || 1; gx = big.x + dx / l * (big.r + e.r + 20); gy = big.y + dy / l * (big.r + e.r + 20); stopAt = 0; }
    }
    if (e.type === 'medic') {
      const c = alienCentroid(e, true), P = alive(S.player) ? S.player : t;
      if (c) { const dx = c.x - P.x, dy = c.y - P.y, l = Math.hypot(dx, dy) || 1; gx = c.x + dx / l * 90; gy = c.y + dy / l * 90; stopAt = 0; }
      for (const o of S.enemies) if (!o.dead && o !== e && o.healedAt !== S.t && dist(o.x, o.y, e.x, e.y) < 160) { o.healedAt = S.t; o.hp = Math.min(o.max, o.hp + 14 * S.mul.hp * edt); } // heals don't stack
    }
    let moving = true;
    if (e.type === 'stinger') {
      if (e.dashT > 0) {
        moving = false; e.dashT -= edt; e.x += e.vx * edt; e.y += e.vy * edt;
        for (const s of liveShips()) if (!e.dashHit && dist(s.x, s.y, e.x, e.y) < e.r + s.r + 2) { hurtShip(s, 16 * dm); e.dashHit = true; }
      } else if (e.tele > 0) {
        moving = false; e.tele -= edt; e.vx *= .85; e.vy *= .85; e.charge = 1 - e.tele / .45;
        if (e.tele <= 0) { const a = Math.atan2(t.y - e.y, t.x - e.x); e.vx = Math.cos(a) * 430; e.vy = Math.sin(a) * 430; e.ang = a; e.dashT = .35; e.dashHit = false; e.charge = 0; sfx('dash'); }
      } else { e.dashCd -= edt; if (e.dashCd <= 0 && dist(e.x, e.y, t.x, t.y) < 170) { e.tele = .45; e.dashCd = rnd(2.5, 3.5); } }
    } else if (e.type === 'drone') {
      if (!e.beam && e.cd <= 0 && e.y > HUD && dist(e.x, e.y, t.x, t.y) < 460) {
        e.cd = d.rate;
        e.beam = {owner: e, friendly: false, x: e.x, y: e.y, ang: Math.atan2(t.y - e.y, t.x - e.x), len: 900, w: 7, phase: 'charge', t: .9, lock: .35, fire: .25, dmg: d.dmg * dm, hit: new Set(), col: d.col};
        S.beams.push(e.beam); sfx('charge');
      }
      e.charge = e.beam && e.beam.phase === 'charge' ? 1 - e.beam.t / .9 : 0;
    } else if (e.type === 'splitter' && e.cd <= 0 && dist(e.x, e.y, t.x, t.y) < 380) {
      e.cd = d.rate; const a = Math.atan2(t.y - e.y, t.x - e.x);
      for (const o of [-.25, 0, .25]) spore(e, a + o, 190, d.dmg * dm); sfx('eshot');
    }
    if (!e.entered) { gx = e.x; gy = HUD + 110; stopAt = 0; } // everyone must come on screen first
    if (moving) {
      const dx = gx - e.x, dy = gy - e.y, dd = Math.hypot(dx, dy) || 1, spd = d.spd * slow;
      let vx = 0, vy = 0;
      if (dd > stopAt) { vx = dx / dd * spd; vy = dy / dd * spd; }
      else if (d.keep && dd < stopAt * .75) { vx = -dx / dd * spd * .6; vy = -dy / dd * spd * .6; }
      if (d.keep) { const side = Math.sin(S.t * .7 + e.wob * .1) * .5; vx += -dy / dd * spd * side; vy += dx / dd * spd * side; }
      const k = Math.min(1, dt * 3); e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k; e.x += e.vx * dt; e.y += e.vy * dt;
      const tr = (e.type === 'juggernaut' ? 1.2 : 6) * edt;
      e.ang += clamp(angDiff(e.ang, Math.atan2(t.y - e.y, t.x - e.x)), -tr, tr);
    }
    if (e.type === 'juggernaut' && e.windup > 0) { // telegraphed ground slam
      e.windup -= edt; e.charge = 1 - e.windup / d.windup;
      if (e.windup <= 0) { e.charge = 0; const fx = e.x + Math.cos(e.ang) * e.r, fy = e.y + Math.sin(e.ang) * e.r; explodeFx(fx, fy, d.slam, d.col); blastS(fx, fy, d.slam, d.dmg * dm); }
    } else if (MELEE[e.type] && e.cd <= 0 && dist(e.x, e.y, t.x, t.y) < e.r + t.r + 8) {
      e.cd = d.rate; e.lunge = .12;
      if (e.type === 'juggernaut') e.windup = d.windup;
      else hurtShip(t, d.dmg * dm);
    }
    e.x = clamp(e.x, e.r, W - e.r); if (e.y > H - e.r) e.y = H - e.r;
    if (e.y > HUD + e.r) e.entered = true;
    if (e.entered && e.y < HUD + e.r) e.y = HUD + e.r; // once on screen, only fleeing lets an alien leave
  }
  S.enemies = S.enemies.filter(e => !e.dead);
}

// ---------- Alien tactics ----------
function evaluateTactics() {
  S.killLog = S.killLog.filter(t => S.t - t < 15);
  const kps = S.killLog.length / 15, P = S.player, hpF = alive(P) ? P.hp / P.max : 0;
  S.hunters = clamp(Math.round(1.5 + kps * 1.6 + (hpF > .7 ? .5 : 0)), HUNTERS.min, HUNTERS.max);
  S.tactic = pick(Object.keys(TACTICS).filter(k => k !== S.tactic));
  if (liveShips().length > 1) S.tacticMsg = {str: TACTICS[S.tactic], t: 3};
  reassignAll();
}
function rankTargets() {
  const cs = liveShips().filter(s => s !== S.player);
  const score = {weakest: s => s.tier * 1000 + s.max, reach: s => -s.d.range, damaged: s => s.hp / s.max,
    threat: s => -(s.d.dmg * TIER_DMG[s.tier] / s.d.rate)};
  return S.tactic === 'nearest' || !score[S.tactic] ? cs : cs.sort((a, b) => score[S.tactic](a) - score[S.tactic](b));
}
function tacticTarget(e, ranked) {
  const P = alive(S.player) ? S.player : null;
  if (!ranked.length) return P || nearestOf(liveShips(), e.x, e.y);
  if (S.tactic === 'nearest') return nearestOf(P ? ranked.concat([P]) : ranked, e.x, e.y);
  return Math.random() < .6 ? ranked[0] : pick(ranked);
}
function reassignAll() {
  const P = alive(S.player) ? S.player : null;
  const list = S.enemies.filter(e => !e.dead && !e.fleeing);
  list.forEach(e => { e.hunter = false; });
  if (P) list.filter(e => e.type !== 'medic' && !e.d.boss).sort((a, b) => dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y))
    .slice(0, S.hunters).forEach(e => { e.hunter = true; e.tgt = P; });
  const ranked = rankTargets();
  for (const e of list) if (!e.hunter) e.tgt = e.d.boss ? (P || ranked[0]) : tacticTarget(e, ranked);
}
function assignOne(e) {
  const P = alive(S.player) ? S.player : null;
  if (e.d.boss) { e.tgt = P || nearestOf(liveShips(), e.x, e.y); return; }
  const hunters = S.enemies.filter(o => o.hunter && !o.dead && o.tgt === P).length;
  if (P && hunters < S.hunters && e.type !== 'medic') { e.hunter = true; e.tgt = P; return; }
  e.hunter = false; e.tgt = tacticTarget(e, rankTargets());
}

// ---------- Projectiles, beams, zones, blasts ----------
function blastA(x, y, r, dmg, col) {
  for (const e of S.enemies) if (!e.dead && dist(x, y, e.x, e.y) < r + e.r) hurtAlien(e, dmg, x, y, true);
  explodeFx(x, y, r, col);
}
function blastS(x, y, r, dmg) { for (const s of liveShips()) if (dist(x, y, s.x, s.y) < r + s.r) hurtShip(s, dmg); }
function updProjectiles(dt) {
  for (const p of S.bullets) {
    p.life -= dt;
    if (p.life <= 0) { if (p.kind === 'missile') blastA(p.x, p.y, p.aoe, p.dmg * .5, p.col); p.dead = true; continue; }
    if (p.homeRate) {
      if (!alienValid(p.home)) p.home = p.kind === 'missile' || p.homeRate > 5 ? nearestAlien(p.x, p.y, 320) : null;
      if (p.home) {
        const cur = Math.atan2(p.vy, p.vx), na = cur + clamp(angDiff(cur, Math.atan2(p.home.y - p.y, p.home.x - p.x)), -p.homeRate * dt, p.homeRate * dt);
        p.vx = Math.cos(na) * p.spd; p.vy = Math.sin(na) * p.spd;
      }
    }
    if (p.kind === 'flame') { const k = Math.pow(.25, dt); p.vx *= k; p.vy *= k; p.r = 4 + (1 - p.life / p.max) * 12; }
    if (p.kind === 'missile' && Math.random() < .6) S.fx.push({k: 'p', x: p.x, y: p.y, vx: rnd(-20, 20), vy: rnd(-20, 20), life: .35, max: .35, s: 3, col: '#c8d0e0'});
    const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * dt / 12));
    for (let st = 0; st < steps && !p.dead; st++) {
      p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
      for (const e of S.enemies) {
        if (e.dead || (p.hit && p.hit.has(e))) continue;
        const rr = e.r + p.r;
        if (Math.abs(e.x - p.x) > rr || Math.abs(e.y - p.y) > rr || dist(e.x, e.y, p.x, p.y) > rr) continue;
        if (p.kind === 'missile') { blastA(p.x, p.y, p.aoe, p.dmg, p.col); p.dead = true; break; }
        if (shieldBlocks(e, p.x - p.vx * .05, p.y - p.vy * .05)) { hurtAlien(e, 0, p.x - p.vx * .05, p.y - p.vy * .05); p.dead = true; break; }
        hurtAlien(e, p.dmg); if (p.kind !== 'flame') spark(p.x, p.y, p.col);
        if (--p.pierce <= 0) { p.dead = true; break; }
        (p.hit || (p.hit = new Set())).add(e);
      }
    }
    if (p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > H + 30) p.dead = true;
  }
  S.bullets = S.bullets.filter(p => !p.dead);
  for (const p of S.ebullets) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0 || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) { p.dead = true; continue; }
    for (const s of liveShips()) if (dist(p.x, p.y, s.x, s.y) < s.r + p.r) { hurtShip(s, p.dmg); spark(p.x, p.y, p.col); p.dead = true; break; }
  }
  S.ebullets = S.ebullets.filter(p => !p.dead);
  for (const b of S.beams) {
    const o = b.owner;
    if (!alive(o) || o.fleeing) { b.dead = true; if (o) o.beam = null; continue; }
    if (S.alienStun > 0 && !b.friendly) { b.dead = true; o.beam = null; continue; }
    b.ang = b.friendly ? o.ang : b.ang;
    b.x = o.x + Math.cos(b.ang) * o.r; b.y = o.y + Math.sin(b.ang) * o.r;
    b.t -= dt * (b.friendly ? 1 : (S.alienSlow > 0 ? .5 : 1));
    if (b.phase === 'charge') {
      if (b.t > b.lock && alive(o.tgt)) b.ang += clamp(angDiff(b.ang, Math.atan2(o.tgt.y - b.y, o.tgt.x - b.x)), -2 * dt, 2 * dt);
      if (!b.friendly) o.ang = b.ang;
      if (b.t <= 0) { b.phase = 'fire'; b.t = b.fire; sfx('laser'); shake(3); }
    } else {
      if (b.sweepRate) b.ang += b.sweepRate * dt;
      if (b.friendly) { for (const e of S.enemies) if (!e.dead && segDist(e.x, e.y, b) < b.w + e.r) { hurtAlien(e, b.dps * dt, b.x, b.y, true); if (Math.random() < .3) spark(e.x, e.y, b.col); } }
      else for (const s of liveShips()) if (!b.hit.has(s) && segDist(s.x, s.y, b) < b.w + s.r) { b.hit.add(s); hurtShip(s, b.dmg); }
      if (b.t <= 0) { b.dead = true; o.beam = null; }
    }
  }
  S.beams = S.beams.filter(b => !b.dead);
  for (const z of S.zones) {
    z.t -= dt;
    if (z.follow) { if (!alive(z.follow)) z.t = 0; else { z.x = z.follow.x; z.y = z.follow.y; } }
    for (const e of S.enemies) if (!e.dead && dist(z.x, z.y, e.x, e.y) < z.r + e.r) hurtAlien(e, z.dps * dt, z.x, z.y, true);
    if (z.kind === 'storm' && Math.random() < dt * 10) { const e = nearestAlien(z.x + rnd(-z.r, z.r), z.y + rnd(-z.r, z.r), z.r); if (e) S.fx.push({k: 'bolt', pts: [[z.x, z.y], [e.x, e.y]], life: .12, max: .12, col: z.col}); }
  }
  S.zones = S.zones.filter(z => z.t > 0);
  for (const s of S.shells) {
    s.t += dt;
    if (s.t >= s.T) {
      s.dead = true; blastA(s.tx, s.ty, s.r, s.dmg, s.col);
      if (s.cluster) for (let i = 0; i < s.cluster; i++) { const a = i / s.cluster * TAU; S.shells.push({sx: s.tx, sy: s.ty, tx: s.tx + Math.cos(a) * rnd(60, 110), ty: s.ty + Math.sin(a) * rnd(60, 110), t: 0, T: .45, r: 45, dmg: s.dmg * .4, col: s.col, h: 40}); }
    }
  }
  S.shells = S.shells.filter(s => !s.dead);
  for (const s of S.strikes) { s.t -= dt; if (s.t <= 0) { s.dead = true; blastA(s.x, s.y, s.r, s.dmg, '#ff4d6d'); burst(s.x, s.y, '#ffd23c', 40, 400); S.hitstop = .08; shake(12); } }
  S.strikes = S.strikes.filter(s => !s.dead);
}
function collide() {
  const bodies = S.ships.filter(s => !s.dead && !(s.dash && s.dash.kind === 'phoenix')).concat(S.enemies.filter(e => !e.dead && !e.fleeing));
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r;
      if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const q = dx * dx + dy * dy;
      if (q >= m * m || q < .01) continue;
      const l = Math.sqrt(q), p = m - l, nx = dx / l, ny = dy / l;
      const ma = a.r * a.r * (a.d.boss ? 50 : 1) * (a.dash ? 20 : 1), mb = b.r * b.r * (b.d.boss ? 50 : 1) * (b.dash ? 20 : 1);
      const ta = mb / (ma + mb), tb = ma / (ma + mb);
      a.x -= nx * p * ta; a.y -= ny * p * ta; b.x += nx * p * tb; b.y += ny * p * tb;
    }
  }
  for (const s of S.ships) if (!s.dead) { s.x = clamp(s.x, 16, W - 16); s.y = clamp(s.y, HUD + 16, H - 16); }
}

// ---------- Drops & power-ups ----------
function rollPU() {
  const ks = Object.keys(POWERUPS); let r = Math.random() * ks.reduce((a, k) => a + POWERUPS[k].w, 0);
  for (const k of ks) { r -= POWERUPS[k].w; if (r <= 0) return k; }
  return 'repair';
}
function applyPU(k) {
  const P = S.player, pu = POWERUPS[k];
  text(P.x, P.y - 30, pu.name.toUpperCase(), pu.col, 15); sfx('pu');
  if (k === 'repair') P.hp = Math.min(P.max, P.hp + P.max * .4);
  else if (k === 'squad') for (const s of liveShips()) s.hp = Math.min(s.max, s.hp + s.max * .25);
  else if (k === 'shield') { P.shieldCd = 0; raiseShield(P); }
  else if (k === 'nuke') { S.fx.push({k: 'flash', x: W / 2, y: H / 2, r: 900, life: .5, max: .5}); shake(20); sfx('big'); for (const e of S.enemies.slice()) hurtAlien(e, e.max * (e.d.boss ? .15 : .6), e.x, e.y, true); }
  else S.pbuff[k] = pu.dur;
}
function updDrops(dt) {
  S.puTimer -= dt;
  if (S.puTimer <= 0) { S.puTimer = rnd(...PU_FLOAT_EVERY); S.drops.push({k: 'pu', type: rollPU(), x: rnd(40, W - 40), y: HUD + 10, vy: 35, t: 20}); }
  const P = alive(S.player) ? S.player : null, mag = S.pbuff.magnet > 0 ? 2000 : 75;
  for (const d of S.drops) {
    d.t -= dt; if (d.vy) d.y += d.vy * dt;
    if (d.t <= 0 || d.y > H + 20) { d.dead = true; continue; }
    if (!P) continue;
    const q = dist(P.x, P.y, d.x, d.y);
    if (q < mag && q > 1) { d.x += (P.x - d.x) / q * 480 * dt; d.y += (P.y - d.y) / q * 480 * dt; }
    if (q < P.r + 14) {
      d.dead = true;
      if (d.k === 'at') { addAT(1); sfx('tech'); text(d.x, d.y - 10, '+1 ALIEN TECH', '#6dff5c', 13); }
      else applyPU(d.type);
    }
  }
  S.drops = S.drops.filter(d => !d.dead);
}

// ---------- Main update ----------
function update(dt) {
  S.t += dt;
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  if (S.tacticMsg) { S.tacticMsg.t -= dt; if (S.tacticMsg.t <= 0) S.tacticMsg = null; }
  if (S.expPop) { S.expPop.t -= dt; if (S.expPop.t <= 0) S.expPop = null; }
  S.shake = Math.max(0, S.shake - dt * 40);
  updFx(dt);
  if (S.phase !== 'wave') return;
  S.wt += dt; S.protectCd -= dt; S.swapCd -= dt; S.alienSlow -= dt; S.alienStun -= dt;
  for (const k in S.pbuff) { S.pbuff[k] -= dt; if (S.pbuff[k] <= 0) delete S.pbuff[k]; }
  const cap = ON_SCREEN_CAP(liveShips().length);
  while (S.spawnQ.length && S.spawnQ[0].at <= S.wt && S.enemies.length < cap) spawnAlien(S.spawnQ.shift().type);
  for (let i = S.returning.length - 1; i >= 0; i--) {
    const r = S.returning[i];
    if (r.at > S.wt) continue;
    S.returning.splice(i, 1);
    const x = rnd(50, W - 50);
    spawnAlien(r.type, x, HUD - 20, {hpFrac: .7, returned: true});
    if (r.esc) spawnAlien(r.esc, clamp(x + 40, 30, W - 30), HUD - 50, {returned: true});
    text(x, HUD + 30, 'THEY\'RE BACK WITH BACKUP', '#ff4d6d', 13);
  }
  if (S.takeover > 0) { S.takeover -= dt; if (S.takeover <= 0) { const n = liveShips().sort((a, b) => b.hp - a.hp)[0]; if (n) setPlayer(n); } }
  for (const s of S.ships) updShip(s, dt);
  updAliens(dt); collide(); updProjectiles(dt); updDrops(dt);
  if (!liveShips().length) { levelEnd(false); return; }
  if (!S.spawnQ.length && !S.returning.length && !S.enemies.length) waveCleared();
}
function updFx(dt) {
  const drag = Math.pow(.03, dt);
  for (const f of S.fx) { f.life -= dt; if (f.k === 'p') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= drag; f.vy *= drag; } else if (f.k === 't') f.y -= 30 * dt; }
  S.fx = S.fx.filter(f => f.life > 0);
}
function waveCleared() {
  const lvlEq = S.mode === 'level' ? S.level : 1 + Math.floor(S.wave / 3);
  const wexp = EXP_WAVE(lvlEq), dur = S.t - S.waveStart, speed = Math.round(clamp((S.par - dur) / S.par, 0, 1) * EXP_SPEED_MAX);
  addExp(wexp + speed);
  for (const d of S.drops) if (d.k === 'at') addAT(1);
  S.drops = []; S.bullets = []; S.ebullets = []; S.beams = []; S.zones = []; S.shells = []; S.strikes = [];
  for (const s of S.ships) { s.dash = null; s.drones = 0; s.beam = null; }
  S.wave++; sfx('clear');
  if (S.mode === 'level' && S.wave >= S.waves) { levelEnd(true); return; }
  S.phase = 'between';
  onWaveCleared({wexp, speed, dur});
}
function nextWave() { if (S && S.phase === 'between') startWave(); }
function levelEnd(win) {
  S.phase = 'over'; S.firing = false;
  const stars = win ? 1 + (S.lost === 0 ? 1 : 0) + (S.playerDowns === 0 ? 1 : 0) : 0;
  let bonus = 0;
  if (win && S.mode === 'level') { bonus = EXP_LEVEL(S.level); addExp(bonus); }
  onLevelEnd({win, stars, bonus});
}
