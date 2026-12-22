// Test-only helper: an auto-player and an economy simulation. Not part of the game.
window.errs = []; addEventListener('error', e => errs.push(e.message + ' @' + e.lineno));
window.bot = (skill) => {
  const S = HTB.S, P = S.player; if (!P || P.dead) return; S.firing = true;
  const e = S.enemies.filter(x => !x.dead).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0];
  if (e && e.type === 'juggernaut') { const a = e.ang + 1.9 * (Math.sin(S.t * .3) > 0 ? 1 : -1), pref = Math.min(P.d.range * .7, 220); P.tx = e.x + Math.cos(a) * pref; P.ty = e.y + Math.sin(a) * pref; }
  else if (e) { const d = Math.hypot(e.x - P.x, e.y - P.y) || 1, pref = Math.min(P.d.range * .8, 260); P.tx = e.x + (P.x - e.x) / d * pref + Math.sin(S.t) * 60; P.ty = Math.max(e.y + (P.y - e.y) / d * pref, 300); }
  for (const j of S.enemies) if (j.windup > 0 && Math.hypot(j.x - P.x, j.y - P.y) < 110) { const l = Math.hypot(P.x - j.x, P.y - j.y) || 1; P.tx = P.x + (P.x - j.x) / l * 120; P.ty = P.y + (P.y - j.y) / l * 120; }
  if (skill) {
    if (P.dmgWin > P.max * .15) HTB.playerShield();
    for (let i = 0; i < 2; i++) if (P.sup[i] && P.sup[i].cd <= 0 && S.enemies.length > 3) HTB.playerSuper(i);
    const b = S.drops[0]; if (b && S.enemies.length < 3) { P.tx = b.x; P.ty = b.y; }
  }
};
window.sim = (mode, level, skill = true, maxSec = 600) => {
  HTB.begin(mode, level); const S = HTB.S; let frames = 0;
  while (frames < maxSec * 60) {
    if (S.phase === 'wave') { bot(skill); HTB.step(6); frames += 6; }
    else if (S.phase === 'between') {
      const p = HTB.profile, tot = S.ships.reduce((a, s) => a + (s.dead || s.hp >= s.max ? 0 : Math.ceil((1 - s.hp / s.max) * (REPAIR_BASE + REPAIR_PER_TIER * s.tier))), 0);
      if (S.ships.some(s => !s.dead && s.hp / s.max < .4) && p.exp >= tot + 50) HTB.ACT.fieldrepair({cur: 'exp'});
      HTB.ACT.next();
    } else break;
  }
  return {win: /CLEARED/.test((document.querySelector('#ov h2') || {}).textContent || ''), wave: S.wave, exp: S.expRun, at: S.atRun, secs: Math.round(S.t), lost: S.lost, stuck: S.phase === 'wave'};
};
window.shop = () => {
  const A = HTB.ACT, P = HTB.profile, order = ['hammer', 'viper', 'lancer', 'hornet', 'tempest'];
  for (const id of SHIP_ORDER) { const s = P.ships[id]; if (s.owned && s.hp < .95) { const c = Math.max(1, Math.ceil((1 - s.hp) * (REPAIR_BASE + REPAIR_PER_TIER * s.tier))); if (P.exp >= c) A.repair({id, cur: 'exp'}); else if (P.at >= atPrice(c)) A.repair({id, cur: 'at'}); } }
  let changed = true;
  while (changed) {
    changed = false;
    const next = order.find(i => !P.ships[i].owned), owned = SHIP_ORDER.filter(i => P.ships[i].owned);
    if (next && (P.exp >= SHIPS[next].price || P.at >= atPrice(SHIPS[next].price))) { A.buy({id: next, cur: P.exp >= SHIPS[next].price ? 'exp' : 'at'}); changed = true; continue; }
    if (next && P.exp + P.at * 3.75 > SHIPS[next].price * .6) break; // saving up for the next ship
    const low = owned.filter(i => P.ships[i].tier < 3).sort((a, b) => P.ships[a].tier - P.ships[b].tier)[0];
    if (low) { const c = UPG_COST[P.ships[low].tier]; if (P.exp >= c) { A.upg({id: low, cur: 'exp'}); changed = true; } else if (P.at >= atPrice(c)) { A.upg({id: low, cur: 'at'}); changed = true; } }
  }
};
window.campaign = (maxLevel = 10, maxRuns = 40, skill = false) => {
  const hist = []; let lvl = 1;
  while (lvl <= maxLevel && hist.length < maxRuns) {
    shop(); const r = sim('level', lvl, skill);
    hist.push(lvl + (r.win ? '✓' : '✗') + (r.stuck ? 'STUCK' : '') + '(w' + r.wave + ',+' + r.exp + 'e,+' + r.at + 't,' + r.secs + 's,lost' + r.lost + ')');
    if (r.win) lvl++;
  }
  const p = HTB.profile;
  return {hist: hist.join(' '), fleet: SHIP_ORDER.filter(i => p.ships[i].owned).map(i => i + 'T' + p.ships[i].tier).join(','), exp: p.exp, at: p.at, errs};
};
'harness loaded';
