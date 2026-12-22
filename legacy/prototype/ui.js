// ============================================================
// UI: profile & saving, rendering, HUD/controls, input, screens.
// ============================================================

// ---------- Profile (saved in this browser) ----------
const PKEY = 'htb3_profile';
function defaultProfile() {
  const ships = {};
  for (const id of SHIP_ORDER) ships[id] = {owned: id === 'falcon', tier: 0, hp: 1, slot2: false, eq: [], spent: 0};
  return {v: 3, exp: START_EXP, at: 0, ships, deploy: ['falcon'], lead: 'falcon', levels: {}, maxLevel: 1, best: 0,
    settings: {overheat: false, mute: false, shake: true}};
}
function fixProfile(p) {
  const d = defaultProfile();
  if (!p || p.v !== 3) return d;
  for (const id of SHIP_ORDER) p.ships[id] = Object.assign({}, d.ships[id], p.ships && p.ships[id]);
  p.settings = Object.assign({}, d.settings, p.settings);
  for (const k of ['exp', 'at', 'maxLevel', 'best']) p[k] = +p[k] || d[k];
  p.levels = p.levels || {}; p.deploy = (p.deploy || []).filter(i => p.ships[i] && p.ships[i].owned);
  if (!p.ships[p.lead] || !p.ships[p.lead].owned) p.lead = SHIP_ORDER.find(i => p.ships[i].owned) || 'falcon';
  if (!p.ships[p.lead].owned) p.ships[p.lead].owned = true;
  if (!p.deploy.includes(p.lead)) p.deploy.unshift(p.lead);
  return p;
}
let profile = defaultProfile();
try { const raw = localStorage.getItem(PKEY); if (raw) profile = fixProfile(JSON.parse(raw)); } catch (e) {}
function saveProfile() { try { localStorage.setItem(PKEY, JSON.stringify(profile)); } catch (e) {} }
const slotsOf = p => p.slot2 ? 2 : 1;
const repairCost = p => p.hp >= 1 ? 0 : Math.max(1, Math.ceil((1 - p.hp) * (REPAIR_BASE + REPAIR_PER_TIER * p.tier)));
function deployList() {
  const ids = [profile.lead, ...profile.deploy.filter(i => i !== profile.lead)].filter(i => profile.ships[i].owned).slice(0, MAX_SQUAD);
  return ids.map(id => { const p = profile.ships[id]; return {id, tier: p.tier, hpFrac: Math.max(.05, p.hp), eq: p.eq.slice(0, slotsOf(p))}; });
}
function pay(exp, cur) {
  const cost = cur === 'at' ? atPrice(exp) : exp;
  if (profile[cur] < cost) { sfx('deny'); return false; }
  profile[cur] -= cost; return true;
}

// ---------- Canvas ----------
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const wrap = document.getElementById('wrap'), stage = document.getElementById('stage');
let K = 1;
function resize() {
  const r = wrap.getBoundingClientRect(), s = Math.max(.2, Math.min((r.width - 8) / W, (r.height - 4) / H)), dpr = Math.min(window.devicePixelRatio || 1, 2);
  stage.style.width = cv.style.width = W * s + 'px'; stage.style.height = cv.style.height = H * s + 'px';
  cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr); K = s * dpr;
}
addEventListener('resize', resize);
function label(str, x, y, size, col, align = 'center', weight = 700) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}
function hbar(x, y, w, h, f, col, bg = '#ffffff22') { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(f, 0, 1), h); }

// ---------- Background ----------
const STARS = Array.from({length: 110}, () => ({x: Math.random() * W, y: Math.random() * H, z: Math.random()}));
function drawBG(t) {
  if (drawBGImage(ctx, bgFor(S), t)) {
    // a few parallax stars on top of the painting keep the sense of speed
    for (const s of STARS) {
      if (s.z < .55) continue;
      const y = (s.y + t * (8 + s.z * 46)) % H;
      ctx.globalAlpha = .2 + s.z * .5; ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, y, .6 + s.z * 1.4, .6 + s.z * 1.4);
    }
    ctx.globalAlpha = 1; return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#120717'); g.addColorStop(.45, '#080a1c'); g.addColorStop(1, '#04060e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const [nx, ny, nr, c] of [[120, 220, 220, '#5a1846'], [360, 520, 260, '#14306a']]) {
    const y = (ny + t * 6) % (H + 400) - 200, rg = ctx.createRadialGradient(nx, y, 0, nx, y, nr);
    rg.addColorStop(0, c + '55'); rg.addColorStop(1, c + '00'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  }
  for (const s of STARS) {
    const y = (s.y + t * (8 + s.z * 46)) % H;
    ctx.globalAlpha = .25 + s.z * .7; ctx.fillStyle = s.z > .85 ? '#cfe8ff' : '#8fa6d8';
    ctx.fillRect(s.x, y, .6 + s.z * 1.6, .6 + s.z * 1.6);
  }
  ctx.globalAlpha = 1;
}

// ---------- World rendering ----------
function drawWorld() {
  const t = S.t, P = S.player;
  for (const z of S.zones) {
    const a = clamp(z.t / Math.min(1, z.max), 0, 1);
    const rg = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r);
    rg.addColorStop(0, z.col + '66'); rg.addColorStop(1, z.col + '00');
    ctx.globalAlpha = a; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
    if (z.kind === 'storm') { ctx.strokeStyle = z.col; ctx.setLineDash([6, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, t * 2, t * 2 + TAU); ctx.stroke(); ctx.setLineDash([]); }
    else for (let i = 0; i < 3; i++) { ctx.globalAlpha = a * .7; dot(ctx, z.x + rnd(-z.r, z.r) * .7, z.y + rnd(-z.r, z.r) * .7, rnd(2, 5), i ? '#ffd23c' : z.col); }
    ctx.globalAlpha = 1;
  }
  for (const d of S.drops) {
    if (d.t < 3 && Math.floor(t * 8) % 2) continue;
    if (d.k === 'at') drawTech(ctx, d.x, d.y, t); else drawPU(ctx, d.type, d.x, d.y, t);
  }
  // medic heal tethers
  ctx.strokeStyle = '#3dffc5'; ctx.lineWidth = 1.5;
  for (const m of S.enemies) if (m.type === 'medic' && !m.dead) for (const o of S.enemies) if (o !== m && !o.dead && o.hp < o.max && dist(o.x, o.y, m.x, m.y) < 160) {
    ctx.globalAlpha = .3 + .2 * Math.sin(t * 8); ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(o.x, o.y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // beams
  for (const b of S.beams) {
    const ex = b.x + Math.cos(b.ang) * b.len, ey = b.y + Math.sin(b.ang) * b.len;
    if (b.phase === 'charge') {
      ctx.strokeStyle = '#ff2a4a'; ctx.globalAlpha = .35 + .4 * Math.abs(Math.sin(t * 18)); ctx.lineWidth = 1.5 + (1 - b.t) * 3;
      ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = .45; ctx.strokeStyle = b.col; ctx.lineWidth = b.w * 2.4; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = b.w * .6; ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }
  // our ships
  for (const s of S.ships) {
    if (s.dead) continue;
    const isP = s === P;
    if (isP) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(t * 1.5); ctx.setLineDash([5, 7]); ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, s.r + 13, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (s.protect > 0) { ctx.strokeStyle = '#ffd23c'; ctx.globalAlpha = .6; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 8, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    drawShip(ctx, s.id, s.tier, s.x, s.y, s.ang, 1, {t, flash: s.flash, alpha: s.invuln > 0 && !s.dash ? .6 : 1, thrust: Math.min(1.4, .6 + Math.hypot(s.vx, s.vy) / 200)});
    if (s.drones > 0) for (const k of [0, 1]) { const a = t * 3 + k * Math.PI; drawShip(ctx, 'falcon', 0, s.x + Math.cos(a) * 38, s.y + Math.sin(a) * 38, s.ang, .45, {t}); }
    if (s.shieldT > 0) {
      ctx.globalAlpha = .18 + .08 * Math.sin(t * 12); dot(ctx, s.x, s.y, s.r + 10, '#38e8ff');
      ctx.globalAlpha = .9; ctx.strokeStyle = '#9ff4ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 10, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (s.buff.fortress) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 14, 0, TAU); ctx.stroke(); }
    hbar(s.x - s.r, s.y + s.r + 8, s.r * 2, 3, s.hp / s.max, s.hp / s.max < .3 ? '#ff4d6d' : isP ? '#ffffff' : s.d.col);
  }
  // aliens
  for (const e of S.enemies) {
    const vis = visible(e), a = e.type === 'cloaker' ? (vis ? .95 : .07 + .05 * Math.sin(t * 9 + e.wob)) : 1;
    if (e.windup > 0) {
      const fx = e.x + Math.cos(e.ang) * e.r, fy = e.y + Math.sin(e.ang) * e.r;
      ctx.globalAlpha = .15 + e.charge * .3; dot(ctx, fx, fy, e.d.slam, '#ff2a4a'); ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ff2a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(fx, fy, e.d.slam * e.charge, 0, TAU); ctx.stroke();
    }
    if (e.type === 'stinger' && e.tele > 0) { ctx.strokeStyle = '#ff2a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (2.4 - e.charge), 0, TAU); ctx.stroke(); }
    if (e.d.boss && e.teleC > 0 && e.tgt) { ctx.strokeStyle = '#ff2a4a'; ctx.globalAlpha = .6; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.tgt.x, e.tgt.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    drawAlien(ctx, e.type, e.x, e.y, e.ang, e.r, t, {flash: e.flash, charge: e.charge, alpha: a, phase: e.phase});
    if (!vis) continue;
    if (!e.d.boss && (e.hp < e.max || e.d.cost >= 4)) hbar(e.x - e.r, e.y - e.r - 10, e.r * 2, 3, e.hp / e.max, e.d.col);
    if (e.hunter && e.tgt === P) { ctx.fillStyle = '#ff2a4a'; ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - e.r - 20); ctx.lineTo(e.x + 5, e.y - e.r - 20); ctx.lineTo(e.x, e.y - e.r - 14); ctx.fill(); }
    if (e.fleeing) label('⇡', e.x, e.y - e.r - 16, 18, '#ffd23c');
    if (S.alienStun > 0) label('✶', e.x + e.r, e.y - e.r, 13, '#b47dff');
  }
  // projectiles
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const p of S.bullets) {
    if (p.kind === 'flame') { const a = p.life / p.max; ctx.globalAlpha = a * .55; dot(ctx, p.x, p.y, p.r, a > .6 ? '#fff6a0' : p.col); continue; }
    if (p.kind === 'missile') { ctx.globalAlpha = 1; dot(ctx, p.x, p.y, 3.5, p.col); dot(ctx, p.x, p.y, 1.8, '#ffffff'); continue; }
    if (p.kind === 'pellet') { ctx.globalAlpha = 1; dot(ctx, p.x, p.y, 2.5, p.col); continue; }
    const k = p.kind === 'rail' ? .04 : .02; ctx.globalAlpha = 1; ctx.strokeStyle = p.col; ctx.lineWidth = p.kind === 'rail' ? 4 : 3;
    ctx.beginPath(); ctx.moveTo(p.x - p.vx * k, p.y - p.vy * k); ctx.lineTo(p.x, p.y); ctx.stroke();
    if (p.kind === 'rail') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  for (const p of S.ebullets) { dot(ctx, p.x, p.y, p.r + 2, p.col); dot(ctx, p.x, p.y, p.r * .5, '#ffffff'); }
  ctx.globalCompositeOperation = 'source-over';
  for (const s of S.shells) {
    const f = s.t / s.T, x = s.sx + (s.tx - s.sx) * f, y = s.sy + (s.ty - s.sy) * f - Math.sin(Math.PI * f) * s.h;
    ctx.strokeStyle = s.col + '66'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(s.tx, s.ty, s.r * (1 - f * .5), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    dot(ctx, x, y, 6, s.col); dot(ctx, x, y, 2.5, '#ffffff');
  }
  for (const s of S.strikes) {
    const f = 1 - s.t / s.T;
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (1.4 - f * .4), 0, TAU); ctx.stroke();
    ctx.globalAlpha = .25 + f * .5; ctx.fillStyle = '#ff4d6d'; ctx.fillRect(s.x - 3 - f * 16, 0, 6 + f * 32, s.y); ctx.globalAlpha = 1;
  }
  // fx
  ctx.globalCompositeOperation = 'lighter';
  for (const f of S.fx) {
    const a = clamp(f.life / f.max, 0, 1);
    if (f.k === 'p') { ctx.globalAlpha = a; ctx.fillStyle = f.col; ctx.fillRect(f.x - f.s / 2, f.y - f.s / 2, f.s, f.s); }
    else if (f.k === 'ring') { ctx.globalAlpha = a; ctx.strokeStyle = f.col; ctx.lineWidth = 2 + 4 * a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r0 + (f.r1 - f.r0) * (1 - a), 0, TAU); ctx.stroke(); }
    else if (f.k === 'flash') { ctx.globalAlpha = a * .6; dot(ctx, f.x, f.y, f.r * .8, '#fff4d0'); }
    else if (f.k === 'bolt') {
      ctx.globalAlpha = a; ctx.strokeStyle = f.col; ctx.lineWidth = 3; ctx.beginPath();
      f.pts.forEach(([x, y], i) => { if (!i) { ctx.moveTo(x, y); return; } const [px, py] = f.pts[i - 1]; ctx.lineTo((px + x) / 2 + rnd(-9, 9), (py + y) / 2 + rnd(-9, 9)); ctx.lineTo(x, y); });
      ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const f of S.fx) if (f.k === 't') { ctx.globalAlpha = clamp(f.life / f.max * 1.6, 0, 1); label(f.str, f.x, f.y, f.size, f.col); }
  ctx.globalAlpha = 1;
}

// ---------- HUD & controls ----------
const BTN = {
  pause: {x: W - 26, y: 29, r: 19},
  fire: {x: W - 64, y: H - 76, r: 44},
  shield: {x: W - 158, y: H - 40, r: 27},
  sup0: {x: W - 166, y: H - 118, r: 27},
  sup1: {x: W - 116, y: H - 178, r: 27},
};
const portraitPos = i => ({x: 30 + i * 50, y: H - 32, r: 21});
const companions = () => S.ships.filter(s => s !== S.player);
function roundBtn(b, fill, stroke, alpha = 1) {
  ctx.globalAlpha = alpha; dot(ctx, b.x, b.y, b.r, fill); ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
}
function cdArc(b, f, col) { if (f <= 0) return; ctx.fillStyle = col; ctx.globalAlpha = .55; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, b.r, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
function drawHUD() {
  const P = S.player;
  const g = ctx.createLinearGradient(0, 0, 0, HUD); g.addColorStop(0, '#0b1026ee'); g.addColorStop(1, '#070a18cc');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HUD); ctx.fillStyle = '#26305a'; ctx.fillRect(0, HUD - 1, W, 1);
  label(S.mode === 'level' ? 'LVL ' + S.level + ' · WAVE ' + Math.min(S.wave + 1, S.waves) + '/' + S.waves : 'ENDLESS · WAVE ' + (S.wave + 1), 12, 15, 14, '#e8f4ff', 'left');
  if (alive(P)) {
    hbar(12, 28, 150, 9, P.hp / P.max, P.hp / P.max < .3 ? '#ff4d6d' : P.d.col);
    label(P.d.name + ' T' + P.tier + ' · ' + Math.ceil(P.hp) + '/' + P.max, 12, 47, 13, '#9fb4d9', 'left', 500);
  } else label('TRANSFERRING CONTROL…', 12, 36, 13, '#ff4d6d', 'left');
  label(profile.exp + ' EXP', 300, 17, 15, '#ffd23c', 'right');
  drawTech(ctx, 312, 39, S.t, .7); label(String(profile.at), 300, 40, 15, '#6dff5c', 'right');
  roundBtn(BTN.pause, '#12224a', '#2b4f8f'); label('II', BTN.pause.x, BTN.pause.y + 1, 15, '#e8f4ff');
  // buffs
  let bx = 172;
  for (const k in S.pbuff) { const pu = POWERUPS[k]; label(pu.glyph + ' ' + Math.ceil(S.pbuff[k]), bx, 33, 13, pu.col, 'left'); bx += 34; }
  if (S.alienSlow > 0) label('STASIS ' + Math.ceil(S.alienSlow), W / 2, HUD + 54, 13, '#9db4ff');
  const huntN = S.enemies.filter(e => e.hunter && e.tgt === P && !e.dead).length;
  if (huntN) label('▼ ' + huntN + ' hunting you', W - 12, HUD + 14, 13, '#ff6b81', 'right', 500);
  const ret = S.returning.length;
  if (ret) label('⇡ ' + ret + ' regrouping', 12, HUD + 14, 13, '#ffd23c', 'left', 500);
  if (S.tacticMsg) { ctx.globalAlpha = clamp(S.tacticMsg.t, 0, 1); label(S.tacticMsg.str, W / 2, HUD + 34, 13, '#ff8fa3', 'center', 500); ctx.globalAlpha = 1; }
  if (S.expPop) { ctx.globalAlpha = clamp(S.expPop.t, 0, 1); label(S.expPop.str, 300, HUD + 14, 13, '#ffd23c', 'right'); ctx.globalAlpha = 1; }
  const boss = S.enemies.find(e => e.d.boss);
  if (boss) { hbar(70, HUD + 70, W - 140, 7, boss.hp / boss.max, '#ff2a4a', '#ff2a4a33'); label('TITAN · PHASE ' + boss.phase, W / 2, HUD + 86, 13, '#ff2a4a'); }
  if (S.phase !== 'wave') return;
  // portraits
  companions().forEach((s, i) => {
    const b = portraitPos(i);
    roundBtn(b, '#0b1230cc', s.dead ? '#3a2030' : s.d.col);
    if (s.dead) { label('✕', b.x, b.y + 1, 18, '#ff4d6d'); return; }
    drawShip(ctx, s.id, s.tier, b.x, b.y + 2, -Math.PI / 2, .62, {t: S.t});
    ctx.strokeStyle = s.hp / s.max < .3 ? '#ff4d6d' : '#5cff8a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * s.hp / s.max); ctx.stroke();
    if (S.swapCd > 0) cdArc(b, S.swapCd / SWAP_CD, '#000000');
  });
  if (companions().length) label('tap to fly', 30 + (companions().length - 1) * 25, H - 62, 13, '#9fb4d9', 'center', 500);
  if (!alive(P)) return;
  // shield
  const sh = BTN.shield;
  roundBtn(sh, '#0b2030cc', '#38e8ff', P.shieldCd > 0 ? .5 : 1); cdArc(sh, P.shieldCd / SHIELD.cd, '#000000');
  label('◎', sh.x, sh.y - 3, 20, '#38e8ff'); label('SHIELD', sh.x, sh.y + 14, 13, '#9ff4ff', 'center', 500);
  // supers
  ['sup0', 'sup1'].forEach((k, i) => {
    const b = BTN[k], q = P.sup[i];
    if (!q) { roundBtn(b, '#0b1020aa', '#2b3a5a', .5); label(i === 1 && !profile.ships[P.id].slot2 ? 'LOCKED' : 'EMPTY', b.x, b.y, 13, '#5a6a8a', 'center', 500); return; }
    roundBtn(b, '#1a1030cc', P.d.col, q.cd > 0 ? .55 : 1); cdArc(b, q.cd / SUPERS[q.k].cd, '#000000');
    const nm = SUPERS[q.k].name.toUpperCase().split(' '), fit = s => Math.min(13, Math.floor(88 / s.length));
    label(nm[0], b.x, b.y - (nm[1] ? 6 : 0), fit(nm[0]), '#ffffff');
    if (nm[1]) label(nm[1], b.x, b.y + 9, fit(nm[1]), '#ffffff', 'center', 500);
    if (q.cd > 0) label(Math.ceil(q.cd) + 's', b.x, b.y + b.r + 9, 13, '#9fb4d9');
  });
  // fire
  const f = BTN.fire;
  roundBtn(f, S.firing ? '#ff4d6d55' : '#2a0c18cc', P.over > 0 ? '#ff4d6d' : '#ff8fa3');
  label('FIRE', f.x, f.y, 17, P.over > 0 ? '#ff4d6d' : '#ffffff');
  if (profile.settings.overheat && P.heat > 0) {
    ctx.strokeStyle = P.over > 0 ? '#ff2a4a' : P.heat > .7 ? '#ffb03e' : '#ffd23c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * P.heat); ctx.stroke();
  }
}
function drawBanner() {
  if (!S.banner) return;
  const a = clamp(S.banner.t / .4, 0, 1), sc = 1 + Math.max(0, S.banner.t - 1.5) * 1.5;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 180); ctx.scale(sc, sc);
  ctx.fillStyle = '#03050ccc'; ctx.fillRect(-W / 2, -22, W, 44);
  label(S.banner.str, 0, 1, S.banner.str.length > 22 ? 18 : 24, S.banner.col); ctx.restore();
}
function draw() {
  ctx.setTransform(K, 0, 0, K, 0, 0);
  if (!S) { drawBG(performance.now() / 1000); return; }
  const sh = S.shake;
  ctx.translate(sh ? rnd(-sh, sh) : 0, sh ? rnd(-sh, sh) : 0);
  drawBG(S.t); drawWorld();
  ctx.setTransform(K, 0, 0, K, 0, 0);
  drawHUD(); drawBanner();
}

// ---------- Input ----------
const ptrs = {}, keys = {};
let keyFire = false;
function pos(e) { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H}; }
const hit = (p, b, pad = 6) => dist(p.x, p.y, b.x, b.y) < b.r + pad;
function syncFire() { if (S) S.firing = keyFire || Object.values(ptrs).some(q => q.m === 'fire'); }
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  audio();
  if (!S || ovOn) return;
  e.preventDefault();
  const p = pos(e);
  if (hit(p, BTN.pause)) { pause(); return; }
  if (S.phase !== 'wave' || S.paused) return;
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  if (e.button === 2 || hit(p, BTN.fire, 10)) { ptrs[e.pointerId] = {m: 'fire'}; syncFire(); return; }
  if (hit(p, BTN.shield)) { playerShield(); return; }
  if (hit(p, BTN.sup0)) { playerSuper(0); return; }
  if (hit(p, BTN.sup1)) { playerSuper(1); return; }
  const cs = companions();
  for (let i = 0; i < cs.length; i++) if (hit(p, portraitPos(i), 2)) { swapTo(cs[i]); return; }
  const P = S.player;
  ptrs[e.pointerId] = {m: 'move', sx: p.x, sy: p.y, tx: alive(P) ? P.x : W / 2, ty: alive(P) ? P.y : H - 150};
});
cv.addEventListener('pointermove', e => {
  const q = ptrs[e.pointerId]; if (!q || !S || q.m !== 'move') return;
  const p = pos(e), P = S.player; if (!alive(P)) return;
  P.tx = clamp(q.tx + (p.x - q.sx) * 1.25, 18, W - 18); P.ty = clamp(q.ty + (p.y - q.sy) * 1.25, HUD + 18, H - 18);
});
function endPtr(e) { delete ptrs[e.pointerId]; syncFire(); }
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (keys[k]) return; keys[k] = true;
  if (!S || ovOn) return;
  if (k === ' ' || k === 'j') { e.preventDefault(); keyFire = true; syncFire(); }
  else if (k === 'k' || k === 'shift') playerShield();
  else if (k === 'q') playerSuper(0);
  else if (k === 'e') playerSuper(1);
  else if ('1234'.includes(k)) { const c = companions()[+k - 1]; if (c) swapTo(c); }
  else if (k === 'p' || k === 'escape') pause();
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ' || k === 'j') { keyFire = false; syncFire(); } });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; keyFire = false; for (const id in ptrs) delete ptrs[id]; syncFire(); });
function keyVec() {
  const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const l = Math.hypot(x, y) || 1; return {x: x / l, y: y / l};
}

// ---------- Screens ----------
const ov = document.getElementById('ov');
let ovOn = false, screen = 'title', confirmKey = null, hangarMsg = '';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const TECH_SVG = '<svg class="tech" viewBox="-11 -11 22 22" aria-hidden="true"><path d="M0-10 6-3 5 7-2 9-7 3-5-5Z" fill="#1d5a1a" stroke="#b6ff9c" stroke-width="1.5"/><path d="M0-10 6-3 0 1-5-5Z" fill="#6dff5c"/></svg>';
const hullBar = f => '<div class="hull"><span style="width:' + Math.round(f * 100) + '%;background:' + (f < .3 ? '#ff4d6d' : f < .6 ? '#ffb03e' : '#5cff8a') + '"></span></div>';
const cur = () => '<div class="cur"><span class="exp">' + profile.exp + ' EXP</span><span class="at">' + TECH_SVG + profile.at + ' Alien Tech</span></div>';
function payBtns(act, id, exp, extra = '') {
  return '<span class="pay"><button data-act="' + act + '" data-id="' + id + '" data-cur="exp"' + extra + (profile.exp < exp ? ' disabled' : '') + '>' + exp + ' EXP</button>' +
    '<button class="tb" data-act="' + act + '" data-id="' + id + '" data-cur="at"' + extra + (profile.at < atPrice(exp) ? ' disabled' : '') + '>' + TECH_SVG + atPrice(exp) + '</button></span>';
}
function show(name, html) {
  screen = name; ov.innerHTML = '<div class="box ' + name + '">' + html + '</div>'; ov.classList.add('on'); ovOn = true; ov.scrollTop = 0;
  for (const c of ov.querySelectorAll('canvas[data-ship]')) {
    const g = c.getContext('2d'), p = profile.ships[c.dataset.ship], dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = 72 * dpr; c.height = 72 * dpr; g.scale(dpr, dpr);
    drawShip(g, c.dataset.ship, p ? p.tier : 0, 36, 38, -Math.PI / 2, 1.3, {t: 0, alpha: p && p.owned ? 1 : .45});
  }
  for (const c of ov.querySelectorAll('canvas[data-alien]')) {
    const g = c.getContext('2d'), k = c.dataset.alien, dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = 56 * dpr; c.height = 56 * dpr; g.scale(dpr, dpr);
    drawAlien(g, k, 28, 28, Math.PI / 2, Math.min(17, ALIENS[k].r * .9), 1);
  }
}
function hide() { ov.classList.remove('on'); ovOn = false; ov.innerHTML = ''; }
function title() {
  S = null; saveProfile();
  show('title', '<img class="crest" src="assets/icon_512.png" alt=""><h2 class="big">TITAN DOOM</h2><p class="sub c">Prototype v0.4 · Human war machines vs. alien lifeforms</p>' + cur() +
    '<button data-act="levels">Campaign</button>' +
    '<button class="alt" data-act="hangar">Hangar · ships, upgrades, repairs</button>' +
    '<button class="alt" data-act="endless">Endless Siege' + (profile.best ? ' · best wave ' + profile.best : '') + '</button>' +
    '<div class="row"><button class="alt" data-act="howto">How to play</button><button class="alt" data-act="settings">Settings</button></div>' +
    '<small>Progress is saved in this browser.</small>');
}
function squadLine() {
  return '<p class="squad">Squad: ' + deployList().map(q => '<b style="color:' + SHIPS[q.id].col + '">' + SHIPS[q.id].name + ' T' + q.tier + '</b>' + (q.id === profile.lead ? ' (you)' : '')).join(', ') + '</p>';
}
function levelsScreen() {
  const n = Math.max(10, profile.maxLevel + 2);
  let h = '<h2>CAMPAIGN</h2>' + cur() + squadLine() + '<div class="lvls">';
  for (let l = 1; l <= n; l++) {
    const lock = l > profile.maxLevel, st = profile.levels[l] || 0;
    const nw = Object.keys(ALIEN_UNLOCK).find(k => ALIEN_UNLOCK[k] === l);
    h += '<button class="lv' + (lock ? ' lock' : '') + '" data-act="play" data-id="' + l + '"' + (lock ? ' disabled' : '') + '><b>' + l + '</b>' +
      '<span class="st">' + '★'.repeat(st) + '☆'.repeat(3 - st) + '</span>' +
      '<span class="tag">' + (isBossLevel(l) ? 'BOSS' : nw ? 'New: ' + ALIENS[nw].name : levelWaves(l) + ' waves') + '</span></button>';
  }
  show('levels', h + '</div><p class="note">Levels 1–2 are gentle. From level 3 each level is ×1.5 harder.</p>' +
    '<div class="row"><button class="alt" data-act="hangar">Hangar</button><button class="alt" data-act="title">Back</button></div>');
}
function hangar() {
  let h = '<h2>HANGAR</h2>' + cur() + '<p class="note">Squad ' + deployList().length + '/' + MAX_SQUAD + ' · ★ marks the ship you fly. Each tier unlocks a new super; a ship can equip ' +
    '1 super, or 2 once you buy its second slot.</p>' + (hangarMsg ? '<p class="msg">' + esc(hangarMsg) + '</p>' : '');
  hangarMsg = '';
  for (const id of SHIP_ORDER) {
    const d = SHIPS[id], p = profile.ships[id];
    h += '<div class="card' + (p.owned ? '' : ' unowned') + '" style="--c:' + d.col + '"><canvas data-ship="' + id + '"></canvas><div class="info">' +
      '<h3>' + d.name + ' <small>' + d.role + (p.owned ? ' · Tier ' + p.tier + '/3' : '') + '</small></h3><p>' + d.desc + '</p>';
    if (!p.owned) {
      h += '<p class="supl">Supers: ' + d.supers.map(k => SUPERS[k].name).join(' · ') + '</p><div class="acts"><span>Buy</span>' + payBtns('buy', id, d.price) + '</div>';
    } else {
      const rc = repairCost(p);
      h += hullBar(p.hp) + '<div class="acts"><span>Hull ' + Math.round(p.hp * 100) + '%</span>' +
        (rc ? payBtns('repair', id, rc) : '') + '</div><div class="sups">';
      d.supers.forEach((k, i) => {
        const un = p.tier > i, on = p.eq.includes(k);
        h += '<button class="chip' + (on ? ' on' : '') + '" data-act="equip" data-id="' + id + '" data-k="' + k + '"' + (un ? '' : ' disabled') + ' title="' + esc(SUPERS[k].desc) + '">' +
          (un ? (on ? '✓ ' : '') + SUPERS[k].name : 'T' + (i + 1) + ': ' + SUPERS[k].name) + '</button>';
      });
      h += '</div><p class="supd">' + d.supers.filter((k, i) => p.tier > i).map(k => '<b>' + SUPERS[k].name + ':</b> ' + SUPERS[k].desc).join('<br>') + '</p>';
      h += '<div class="acts"><span>Slots ' + p.eq.length + '/' + slotsOf(p) + '</span>' + (p.slot2 ? '' : '<span>2nd slot</span>' + payBtns('slot', id, SLOT2_COST)) + '</div>';
      if (p.tier < 3) h += '<div class="acts"><span>Upgrade to T' + (p.tier + 1) + ' · unlocks ' + SUPERS[d.supers[p.tier]].name + '</span>' + payBtns('upg', id, UPG_COST[p.tier]) + '</div>';
      const dep = profile.deploy.includes(id), lead = profile.lead === id, refund = Math.floor(p.spent * SELL_RATE);
      const owned = SHIP_ORDER.filter(i => profile.ships[i].owned).length;
      h += '<div class="acts">' +
        '<button class="sm' + (dep ? ' on' : '') + '" data-act="deploy" data-id="' + id + '"' + (lead ? ' disabled' : '') + '>' + (dep ? '✓ In squad' : 'Add to squad') + '</button>' +
        '<button class="sm' + (lead ? ' on' : '') + '" data-act="lead" data-id="' + id + '">' + (lead ? '★ You fly this' : 'Fly this ship') + '</button>' +
        (owned > 1 ? '<button class="sm danger" data-act="sell" data-id="' + id + '">' + (confirmKey === 'sell' + id ? 'Confirm: sell for ' + refund + ' EXP' : 'Sell · ' + refund + ' EXP') + '</button>' : '') +
        '</div>';
    }
    h += '</div></div>';
  }
  show('hangar', h + '<div class="row"><button data-act="levels">Campaign</button><button class="alt" data-act="title">Menu</button></div>');
}
function howto() {
  show('howto', '<h2>HOW TO PLAY</h2><ul>' +
    '<li><b>Move:</b> drag anywhere with one thumb. Ships are solid: you can\'t fly through allies or aliens.</li>' +
    '<li><b>Shoot:</b> hold <b>FIRE</b>. Tap for bursts, hold for full auto. Your ship turns toward the nearest alien by itself.</li>' +
    '<li><b>Shield:</b> a small bubble around your ship for 2.5s. Companions raise theirs when they\'re under heavy fire.</li>' +
    '<li><b>Supers:</b> the two buttons above FIRE. Unlock them by upgrading ships in the Hangar.</li>' +
    '<li><b>Switch ships:</b> tap a companion portrait (bottom left) to fly it. If your ship is destroyed you take over another one.</li>' +
    '<li><b>Companions</b> fight whoever attacks them, and rush to defend you for 2s when you get hit.</li>' +
    '<li><b>Aliens</b> change tactics every few kills. The better you do, the more of them hunt you (red ▼ markers, up to 4). Some flee when hurt and come back with backup: finish them!</li>' +
    '<li><b>Collect</b> green Alien Tech crystals and power-ups by flying over them. EXP is earned for kills, waves and speed.</li></ul>' +
    '<small>Laptop: WASD to move · hold Space or right mouse to fire · K shield · Q/E supers · 1–4 switch ship · P pause</small>' +
    '<p class="aliens">' + Object.keys(ALIENS).filter(k => k !== 'spawn').map(k => '<span><canvas data-alien="' + k + '"></canvas><b>' + ALIENS[k].name + '</b>' + esc(ALIENS[k].quirk) + '</span>').join('') + '</p>' +
    '<button data-act="title">Back</button>');
}
function settings(from) {
  const s = profile.settings, tg = (k, l, d) => '<button class="tg' + (s[k] ? ' on' : '') + '" data-act="toggle" data-id="' + k + '" data-from="' + (from || '') + '"><b>' + l + '</b><span>' + d + '</span><i>' + (s[k] ? 'ON' : 'OFF') + '</i></button>';
  show('settings', '<h2>SETTINGS</h2>' +
    tg('overheat', 'Overheat', 'Holding FIRE heats your guns; full heat locks them for 1.5s.') +
    tg('mute', 'Mute sound', 'Turns all sound effects off.') +
    tg('shake', 'Screen shake', 'Camera shake on explosions and hits.') +
    '<h3>Testing tools</h3><div class="row"><button class="alt" data-act="cheat">+5000 EXP & +500 Alien Tech</button><button class="alt" data-act="unlock">Unlock levels 1–15</button></div>' +
    '<button class="alt danger" data-act="reset">' + (confirmKey === 'reset' ? 'Tap again to erase ALL progress' : 'Reset progress') + '</button>' +
    '<button data-act="' + (from === 'pause' ? 'resume' : 'title') + '">' + (from === 'pause' ? 'Back to battle' : 'Back') + '</button>');
}
function pause() {
  if (!S || S.phase === 'over' || ovOn) return;
  S.paused = true; S.firing = false;
  show('pause', '<h2>PAUSED</h2><p>' + (S.mode === 'level' ? 'Level ' + S.level + ' · ' : 'Endless · ') + 'Wave ' + (S.wave + 1) + ' · ' + S.kills + ' kills</p>' +
    '<p class="sub">Earned so far: ' + S.expRun + ' EXP · ' + S.atRun + ' Alien Tech</p>' +
    '<button data-act="resume">Resume</button><button class="alt" data-act="settings" data-from="pause">Settings</button>' +
    '<button class="alt danger" data-act="retreat">Retreat (keep earnings)</button>');
}
// Hooks for the Android wrapper (MainActivity): hardware back button and app-to-background
window.appPause = () => { if (S && !ovOn && S.phase !== 'over') pause(); };
window.appBack = () => {
  if (S && !ovOn && S.phase !== 'over') { pause(); return 'paused'; }
  if (screen === 'pause') { ACT.resume(); return 'resumed'; }
  if (S && screen === 'settings') { hide(); pause(); return 'paused'; }
  if (S) return 'stay';                 // wave-cleared / level-end panels need a button choice
  if (screen === 'title') return 'exit';
  title(); return 'title';
};
function liveRepairCost(s) { return s.dead || s.hp >= s.max ? 0 : Math.max(1, Math.ceil((1 - s.hp / s.max) * (REPAIR_BASE + REPAIR_PER_TIER * s.tier))); }
function onWaveCleared(info) {
  S.firing = false; saveProfile();
  const total = S.ships.reduce((a, s) => a + liveRepairCost(s), 0);
  let rows = S.ships.map(s => '<div class="srow"><b style="color:' + s.d.col + '">' + s.d.name + (s === S.player ? ' (you)' : '') + '</b>' +
    (s.dead ? '<span class="down">DOWN · repair in hangar</span>' : hullBar(s.hp / s.max) + '<span>' + Math.round(s.hp / s.max * 100) + '%</span>') + '</div>').join('');
  show('between', '<h2>WAVE ' + S.wave + ' CLEARED</h2>' +
    '<p>+' + info.wexp + ' EXP wave' + (info.speed ? ' · +' + info.speed + ' EXP speed bonus' : '') + ' · ' + Math.round(info.dur) + 's</p>' + cur() + rows +
    (total ? '<div class="acts"><span>Repair squad</span>' + payBtns('fieldrepair', '', total) + '</div>' : '<p class="note">Squad is at full hull.</p>') +
    '<button data-act="next">' + (S.mode === 'level' ? 'Wave ' + (S.wave + 1) + ' / ' + S.waves : 'Wave ' + (S.wave + 1)) + ' ▶</button>' +
    '<button class="alt danger" data-act="retreat">Retreat (keep earnings)</button>');
}
function commitShips() {
  for (const s of S.ships) profile.ships[s.id].hp = s.dead ? SALVAGE_HP : clamp(s.hp / s.max, .05, 1);
}
function onLevelEnd(r) {
  commitShips();
  if (S.mode === 'level' && r.win) {
    profile.levels[S.level] = Math.max(profile.levels[S.level] || 0, r.stars);
    profile.maxLevel = Math.max(profile.maxLevel, S.level + 1);
  }
  if (S.mode === 'endless') profile.best = Math.max(profile.best, S.wave);
  saveProfile();
  const earned = '<p>Earned this run: <b class="exp">' + S.expRun + ' EXP</b> · <b class="at">' + S.atRun + ' Alien Tech</b>' + (r.bonus ? ' (incl. ' + r.bonus + ' EXP level bonus)' : '') + '</p>';
  if (r.win) {
    show('end', '<h2>LEVEL ' + S.level + ' CLEARED</h2><div class="stars">' + '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) + '</div>' +
      '<p class="note">★ Win · ★ No ships lost (' + S.lost + ' lost) · ★ Your ship never went down (' + S.playerDowns + ')</p>' + earned + cur() +
      '<button data-act="play" data-id="' + (S.level + 1) + '">Level ' + (S.level + 1) + ' ▶</button>' +
      '<div class="row"><button class="alt" data-act="hangar">Hangar</button><button class="alt" data-act="play" data-id="' + S.level + '">Replay</button></div>');
  } else {
    show('end', '<h2 class="bad">' + (S.mode === 'endless' ? 'SIEGE OVER' : S.retreated ? 'RETREATED' : 'SQUAD DESTROYED') + '</h2>' +
      '<p>' + (S.mode === 'endless' ? 'You reached wave ' + (S.wave + 1) + '. Best: wave ' + profile.best + '.' : 'Level ' + S.level + ', wave ' + (S.wave + 1) + '.') + '</p>' + earned + cur() +
      '<p class="note">You keep everything you earned. Destroyed ships return at ' + Math.round(SALVAGE_HP * 100) + '% hull. Repair and upgrade in the Hangar.</p>' +
      '<button data-act="hangar">Hangar</button><div class="row"><button class="alt" data-act="' + (S.mode === 'endless' ? 'endless' : 'play') + '" data-id="' + S.level + '">Retry</button><button class="alt" data-act="title">Menu</button></div>');
  }
}
function begin(mode, level) {
  hide(); for (const id in ptrs) delete ptrs[id]; keyFire = false;
  startRun(mode, level, deployList());
}
const ACT = {
  title, levels: levelsScreen, hangar, howto, settings: d => settings(d.from),
  play: d => begin('level', +d.id), endless: () => begin('endless', 1),
  resume: () => { hide(); if (S) S.paused = false; },
  next: () => { hide(); nextWave(); },
  retreat: () => { hide(); S.paused = false; S.retreated = true; levelEnd(false); },
  buy: d => { const p = profile.ships[d.id]; if (p.owned || !pay(SHIPS[d.id].price, d.cur)) return; Object.assign(p, {owned: true, tier: 0, hp: 1, eq: [], slot2: false, spent: SHIPS[d.id].price}); if (profile.deploy.length < MAX_SQUAD) profile.deploy.push(d.id); hangarMsg = SHIPS[d.id].name + ' joined your fleet!'; sfx('clear'); },
  upg: d => { const p = profile.ships[d.id]; if (p.tier >= 3 || !pay(UPG_COST[p.tier], d.cur)) return; p.spent += UPG_COST[p.tier]; p.tier++; const k = SHIPS[d.id].supers[p.tier - 1]; if (p.eq.length < slotsOf(p)) p.eq.push(k); hangarMsg = SHIPS[d.id].name + ' reached Tier ' + p.tier + ': ' + SUPERS[k].name + ' unlocked.'; sfx('clear'); },
  slot: d => { const p = profile.ships[d.id]; if (p.slot2 || !pay(SLOT2_COST, d.cur)) return; p.slot2 = true; p.spent += SLOT2_COST; sfx('pu'); },
  repair: d => { const p = profile.ships[d.id]; if (!pay(repairCost(p), d.cur)) return; p.hp = 1; sfx('pu'); },
  equip: d => { const p = profile.ships[d.id], i = p.eq.indexOf(d.k); if (i >= 0) p.eq.splice(i, 1); else { if (p.eq.length >= slotsOf(p)) p.eq.shift(); p.eq.push(d.k); } },
  deploy: d => { const i = profile.deploy.indexOf(d.id); if (i >= 0) profile.deploy.splice(i, 1); else if (profile.deploy.length < MAX_SQUAD) profile.deploy.push(d.id); else hangarMsg = 'Squad is full (' + MAX_SQUAD + ' ships). Remove one first.'; },
  lead: d => { profile.lead = d.id; if (!profile.deploy.includes(d.id)) { if (profile.deploy.length >= MAX_SQUAD) profile.deploy.pop(); profile.deploy.unshift(d.id); } },
  sell: d => {
    if (confirmKey !== 'sell' + d.id) { confirmKey = 'sell' + d.id; return; }
    const p = profile.ships[d.id], refund = Math.floor(p.spent * SELL_RATE);
    profile.exp += refund; Object.assign(p, {owned: false, tier: 0, hp: 1, eq: [], slot2: false, spent: 0});
    profile.deploy = profile.deploy.filter(i => i !== d.id);
    if (profile.lead === d.id) { profile.lead = SHIP_ORDER.find(i => profile.ships[i].owned); if (!profile.deploy.includes(profile.lead)) profile.deploy.unshift(profile.lead); }
    hangarMsg = 'Sold for ' + refund + ' EXP.';
  },
  fieldrepair: d => {
    const total = S.ships.reduce((a, s) => a + liveRepairCost(s), 0);
    if (!pay(total, d.cur)) return;
    for (const s of S.ships) if (!s.dead) s.hp = s.max;
    sfx('pu'); onWaveCleared({wexp: 0, speed: 0, dur: S.t - S.waveStart});
  },
  toggle: d => { profile.settings[d.id] = !profile.settings[d.id]; saveProfile(); settings(d.from); },
  cheat: () => { profile.exp += 5000; profile.at += 500; saveProfile(); hangarMsg = 'Added 5000 EXP and 500 Alien Tech.'; hangar(); },
  unlock: () => { profile.maxLevel = Math.max(profile.maxLevel, 15); saveProfile(); levelsScreen(); },
  reset: () => { if (confirmKey !== 'reset') { confirmKey = 'reset'; settings(); return; } profile = defaultProfile(); saveProfile(); title(); },
};
ov.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return;
  audio();
  const act = b.dataset.act, keep = act === 'sell' || act === 'reset';
  if (!keep) confirmKey = null;
  const fn = ACT[act]; if (!fn) return;
  const y = ov.scrollTop;
  fn(b.dataset);
  if (['buy', 'upg', 'slot', 'repair', 'equip', 'deploy', 'lead', 'sell'].includes(act)) { saveProfile(); hangar(); ov.scrollTop = y; }
});

// ---------- Loop & boot ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (S && !S.paused && !ovOn) {
    S.keyVec = keyVec();
    if (S.hitstop > 0) S.hitstop -= dt;
    else { const n = Math.ceil(dt / .017); for (let i = 0; i < n && S && S.phase !== 'over'; i++) update(dt / n); }
  }
  draw();
  requestAnimationFrame(frame);
}
function boot(data) {
  let stored = false;
  try { stored = !!localStorage.getItem(PKEY); } catch (e) {}
  if (data && data.profile && !stored) profile = fixProfile(data.profile);
  resize(); title(); requestAnimationFrame(frame);
}
window.HTB = {get S() { return S; }, get profile() { return profile; }, step: n => { for (let i = 0; i < n && S && S.phase === 'wave'; i++) { S.keyVec = keyVec(); update(1 / 60); } },
  begin, ACT, swapTo, playerSuper, playerShield}; // debug handle for automated testing
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({profile}));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data ? hot.data : {});
