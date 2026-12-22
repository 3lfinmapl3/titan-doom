// ============================================================
// Art: everything is drawn in code (no image files).
// Our side = human war machines (metal hulls, thrusters).
// Their side = advanced alien lifeforms (carapace, glowing cores).
// ============================================================

// Hull outlines are the right half of each ship, nose (top) to tail; the left half is mirrored.
// Units: 1 = ship radius. Nose points to -y.
const SHIP_ART = {
  falcon:  {hull: [[0, -1.3], [.22, -.75], [.34, -.25], [1.05, .5], [1.0, .72], [.42, .5], [.34, .85], [0, .72]],
            cockpit: [0, -.42, .15, .3], engines: [[.2, .86]], tips: [[1.0, .6]], canard: [.3, -.55], stripes: [[.38, -.05, .92, .52]]},
  hammer:  {hull: [[0, -1.0], [.5, -1.0], [.62, -.8], [.68, -.3], [1.2, -.05], [1.28, .45], [.95, .62], [.7, .95], [0, .95]],
            cockpit: [0, -.25, .2, .25], engines: [[.45, .98], [.15, .98]], tips: [[1.2, .2]], canard: [.66, -.7], stripes: [[.75, .05, 1.15, .3]]},
  viper:   {hull: [[0, -1.0], [.12, -1.05], [.2, -1.35], [.3, -.9], [.4, -.2], [.9, .65], [.75, .8], [.25, .6], [0, .95]],
            cockpit: [0, -.25, .13, .28], engines: [[0, .95]], tips: [[.86, .7]], canard: [.42, -.5], stripes: [[.42, 0, .82, .62]]},
  lancer:  {hull: [[0, -1.65], [.1, -1.2], [.16, -.3], [.72, .55], [.68, .72], [.2, .6], [.18, .9], [0, .8]],
            cockpit: [0, -.05, .1, .25], engines: [[.12, .92]], tips: [[.7, .62]], canard: [.2, -.7], stripes: [[.2, .05, .66, .58]]},
  hornet:  {hull: [[0, -1.05], [.25, -.7], [.32, -.15], [1.1, -.05], [1.1, .3], [.4, .35], [.38, .8], [0, .7]],
            cockpit: [0, -.45, .14, .25], engines: [[.22, .82]], tips: [[1.1, .12]], canard: [.28, -.6], stripes: [[.4, .1, 1.0, .1]]},
  tempest: {hull: [[0, -.85], [.5, -.3], [.85, .15], [.55, .55], [.3, .9], [0, .75]],
            cockpit: [0, -.15, .16, .22], engines: [[.18, .9]], tips: [[.85, .15]], canard: [.42, -.45], stripes: [[.3, .2, .7, .3]]},
};

function symPath(g, u, pts) {
  g.beginPath(); g.moveTo(pts[0][0] * u, pts[0][1] * u);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * u, pts[i][1] * u);
  for (let i = pts.length - 1; i >= 0; i--) g.lineTo(-pts[i][0] * u, pts[i][1] * u);
  g.closePath();
}
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, TAU); }
function dot(g, x, y, r, col) { g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, TAU); if (col) { g.fillStyle = col; g.fill(); } }

// Draw one of our war machines. scale = 1 gives a ship of SHIPS[id].r at tier size.
function drawShipVec(g, id, tier, x, y, ang, scale = 1, o = {}) {
  const A = SHIP_ART[id], col = SHIPS[id].col, u = SHIPS[id].r * TIER_SIZE[tier] * scale;
  const t = o.t ?? performance.now() / 1000, alpha = o.alpha ?? 1;
  g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.globalAlpha = alpha;
  // engine flames
  const engines = A.engines.slice();
  if (tier >= 2) A.tips.forEach(([tx, ty]) => engines.push([tx * .8, ty + .15]));
  const fl = .75 + .25 * Math.sin(t * 43 + x * .1) * (o.thrust ?? 1);
  g.globalCompositeOperation = 'lighter';
  for (const [ex, ey] of engines) for (const s of ex ? [1, -1] : [1]) {
    g.globalAlpha = alpha * .75; g.fillStyle = col; ell(g, ex * u * s, (ey + .35 * fl) * u, .13 * u, .42 * u * fl); g.fill();
    g.globalAlpha = alpha; g.fillStyle = '#ffffff'; ell(g, ex * u * s, (ey + .12) * u, .06 * u, .18 * u * fl); g.fill();
  }
  g.globalAlpha = alpha * (.06 + tier * .03); dot(g, 0, 0, 1.25 * u, col);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
  // hull
  const gr = g.createLinearGradient(-u, 0, u, 0);
  gr.addColorStop(0, '#161d2e'); gr.addColorStop(.5, tier >= 3 ? '#8a98ba' : '#66759a'); gr.addColorStop(1, '#161d2e');
  symPath(g, u, A.hull); g.fillStyle = gr; g.fill();
  g.lineWidth = Math.max(1, .07 * u); g.strokeStyle = '#05080f'; g.stroke();
  g.strokeStyle = col; g.globalAlpha = alpha * .9; g.lineWidth = Math.max(1, .05 * u); g.stroke(); g.globalAlpha = alpha;
  // panel line down the spine
  g.strokeStyle = '#0b1020'; g.lineWidth = Math.max(.8, .04 * u);
  g.beginPath(); g.moveTo(0, A.hull[0][1] * u * .7); g.lineTo(0, .7 * u); g.stroke();
  // accent stripes
  g.strokeStyle = col; g.lineWidth = .12 * u; g.lineCap = 'round';
  for (const [x1, y1, x2, y2] of A.stripes) for (const s of [1, -1]) { g.beginPath(); g.moveTo(x1 * u * s, y1 * u); g.lineTo(x2 * u * s, y2 * u); g.stroke(); }
  // type-specific hardware
  if (id === 'hammer') {
    g.fillStyle = '#0d1220';
    for (const s of [1, -1]) { g.fillRect(.22 * u * s - .07 * u, -1.32 * u, .14 * u, .4 * u); dot(g, .22 * u * s, -1.32 * u, .07 * u, col); }
    g.strokeStyle = '#ffd23c'; g.lineWidth = .07 * u;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * .22 * u, -.98 * u); g.lineTo(i * .22 * u + .12 * u, -.8 * u); g.stroke(); }
  } else if (id === 'viper') {
    g.globalCompositeOperation = 'lighter'; dot(g, 0, -1.12 * u, .14 * u * fl, col); g.globalCompositeOperation = 'source-over';
    for (const s of [1, -1]) { g.fillStyle = '#0d1a14'; ell(g, .56 * u * s, .15 * u, .13 * u, .3 * u); g.fill(); g.strokeStyle = col; g.lineWidth = .06 * u; g.stroke(); dot(g, .56 * u * s, .15 * u, .06 * u, col); }
  } else if (id === 'lancer') {
    g.strokeStyle = col; g.lineWidth = .07 * u;
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(.14 * u * s, -1.55 * u); g.lineTo(.14 * u * s, -.35 * u); g.stroke(); }
    g.globalCompositeOperation = 'lighter'; dot(g, 0, -1.5 * u, .09 * u, '#ffffff'); g.globalCompositeOperation = 'source-over';
  } else if (id === 'hornet') {
    for (const s of [1, -1]) {
      g.fillStyle = '#111827'; g.fillRect(.6 * u * s - .2 * u, -.25 * u, .4 * u, .5 * u);
      for (let i = 0; i < 3; i++) dot(g, (.6 + (i - 1) * .12) * u * s, -.25 * u, .05 * u, col);
    }
  } else if (id === 'tempest') {
    g.strokeStyle = '#2a2040'; g.lineWidth = .14 * u;
    for (const s of [1, -1]) {
      g.beginPath(); g.moveTo(.45 * u * s, -.3 * u); g.quadraticCurveTo(.85 * u * s, -.6 * u, .6 * u * s, -1.0 * u); g.stroke();
      g.globalCompositeOperation = 'lighter'; dot(g, .6 * u * s, -1.0 * u, (.13 + .03 * Math.sin(t * 20)) * u, col); g.globalCompositeOperation = 'source-over';
    }
    g.strokeStyle = col; g.lineWidth = .05 * u; g.beginPath(); g.arc(0, .35 * u, .38 * u, 0, TAU); g.stroke();
  }
  // tier upgrades: each tier adds visible hardware
  if (tier >= 1) {
    const [cxp, cyp] = A.canard; g.fillStyle = '#3a4766'; g.strokeStyle = col; g.lineWidth = .04 * u;
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(cxp * u * s, cyp * u); g.lineTo((cxp + .35) * u * s, (cyp + .25) * u); g.lineTo(cxp * u * s, (cyp + .22) * u); g.closePath(); g.fill(); g.stroke(); }
  }
  if (tier >= 2) {
    for (const [tx, ty] of A.tips) for (const s of [1, -1]) {
      g.fillStyle = '#0d1220'; g.fillRect(tx * u * s - .09 * u, (ty - .3) * u, .18 * u, .45 * u);
      g.fillStyle = col; g.fillRect(tx * u * s - .05 * u, (ty - .34) * u, .1 * u, .12 * u);
    }
  }
  if (tier >= 3) {
    g.strokeStyle = '#ffd23c'; g.lineWidth = .06 * u; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, A.hull[0][1] * u); g.lineTo(0, (A.cockpit[1] - A.cockpit[3]) * u); g.stroke();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (.35 + .15 * Math.sin(t * 5));
    symPath(g, u * 1.1, A.hull); g.strokeStyle = col; g.lineWidth = .1 * u; g.stroke();
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = alpha;
  }
  // cockpit glass
  const [kx, ky, krx, kry] = A.cockpit;
  const cg = g.createLinearGradient(0, (ky - kry) * u, 0, (ky + kry) * u);
  cg.addColorStop(0, '#d8fbff'); cg.addColorStop(1, '#1d4f80');
  ell(g, kx * u, ky * u, krx * u, kry * u); g.fillStyle = cg; g.fill(); g.strokeStyle = '#05080f'; g.lineWidth = Math.max(.8, .04 * u); g.stroke();
  if (o.flash > 0) { g.globalAlpha = .75; symPath(g, u, A.hull); g.fillStyle = '#ffffff'; g.fill(); }
  g.restore();
}

// ---------- Aliens: forward = +x ----------
function carapace(g, r, col) {
  const gr = g.createRadialGradient(-r * .2, -r * .3, r * .1, 0, 0, r * 1.2);
  gr.addColorStop(0, '#5a1846'); gr.addColorStop(.6, '#2a0a22'); gr.addColorStop(1, '#12040e');
  return gr;
}
function glow(g, x, y, r, col, a = .3) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= Math.min(1, a * 1.6);
  if (col.length === 7) { // soft radial falloff instead of a hard disc
    const rg = g.createRadialGradient(x, y, 0, x, y, Math.max(.1, r));
    rg.addColorStop(0, col); rg.addColorStop(.45, col + '66'); rg.addColorStop(1, col + '00');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, Math.max(.1, r), 0, TAU); g.fill();
  } else dot(g, x, y, r, col);
  g.restore();
}
function drawAlienVec(g, type, x, y, ang, r, t, o = {}) {
  const col = o.col || ALIENS[type].col;
  g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = o.alpha ?? 1;
  g.lineJoin = 'round'; g.lineCap = 'round';
  glow(g, 0, 0, r * 1.5, col, .1 + (o.charge || 0) * .5);
  const shell = carapace(g, r, col);
  if (type === 'stinger') {
    const flap = .65 + Math.sin(t * 38 + x) * .35;
    g.globalAlpha *= .45; g.fillStyle = col;
    for (const s of [1, -1]) { ell(g, -.05 * r, .75 * r * s, .6 * r, .32 * r * flap, .5 * s); g.fill(); }
    g.globalAlpha = o.alpha ?? 1;
    g.fillStyle = shell; g.strokeStyle = col; g.lineWidth = .1 * r;
    g.beginPath(); g.moveTo(-1.1 * r, -.12 * r); g.lineTo(-1.6 * r, 0); g.lineTo(-1.1 * r, .12 * r); g.fill(); g.stroke();
    ell(g, -.55 * r, 0, .65 * r, .4 * r); g.fill(); g.stroke();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-.55 * r - i * .2 * r + .2 * r, 0, .38 * r, -1.2, 1.2); g.stroke(); }
    ell(g, .15 * r, 0, .4 * r, .32 * r); g.fill(); g.stroke();
    dot(g, .65 * r, 0, .3 * r, '#2a0a22'); g.stroke();
    g.lineWidth = .14 * r;
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(.8 * r, .15 * r * s); g.quadraticCurveTo(1.3 * r, .4 * r * s, 1.3 * r, .02 * r * s); g.stroke(); }
    dot(g, .78 * r, .13 * r, .08 * r, '#ffffff'); dot(g, .78 * r, -.13 * r, .08 * r, '#ffffff');
  } else if (type === 'drone') {
    g.strokeStyle = col; g.lineWidth = .14 * r; g.globalAlpha *= .8;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i - 2.5) * .32; g.beginPath(); g.moveTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7);
      const w = Math.sin(t * 6 + i) * .3;
      g.quadraticCurveTo(Math.cos(a + w) * r * 1.4, Math.sin(a + w) * r * 1.4, Math.cos(a - w * .5) * r * 2, Math.sin(a - w * .5) * r * 2); g.stroke();
    }
    g.globalAlpha = o.alpha ?? 1;
    dot(g, 0, 0, r, null); g.fillStyle = shell; g.fill(); g.lineWidth = .1 * r; g.stroke();
    for (const a of [-2.2, 2.2, Math.PI]) { g.beginPath(); g.arc(0, 0, r * .82, a - .45, a + .45); g.stroke(); }
    const ch = o.charge || 0;
    ell(g, .2 * r, 0, .55 * r, .45 * r); g.fillStyle = '#f4e6f0'; g.fill();
    dot(g, .3 * r, 0, (.3 + ch * .12) * r, ch > 0 ? '#ff2a4a' : col);
    if (ch > 0) glow(g, .3 * r, 0, r * (.6 + ch), '#ff2a4a', .6);
    g.fillStyle = '#12040e'; ell(g, .36 * r, 0, .07 * r, .22 * r); g.fill();
  } else if (type === 'splitter' || type === 'spawn') {
    const pods = type === 'spawn' ? [0] : [0, 2.1, -2.1];
    g.fillStyle = shell; g.strokeStyle = col; g.lineWidth = .1 * r;
    if (pods.length > 1) { g.beginPath(); pods.forEach((a, i) => { const px = Math.cos(a) * .5 * r, py = Math.sin(a) * .5 * r; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.fill(); g.stroke(); }
    for (const a of pods) {
      const px = Math.cos(a) * (pods.length > 1 ? .5 : 0) * r, py = Math.sin(a) * (pods.length > 1 ? .5 : 0) * r, pr = (pods.length > 1 ? .55 : .95) * r;
      for (let k = 0; k < 5; k++) { const sa = a + (k - 2) * .6; g.beginPath(); g.moveTo(px + Math.cos(sa) * pr, py + Math.sin(sa) * pr); g.lineTo(px + Math.cos(sa) * pr * 1.45, py + Math.sin(sa) * pr * 1.45); g.stroke(); }
      dot(g, px, py, pr, null); g.fillStyle = shell; g.fill(); g.stroke();
      dot(g, px, py, pr * (.35 + .08 * Math.sin(t * 7 + a)), col);
    }
  } else if (type === 'juggernaut') {
    g.strokeStyle = '#3a1020'; g.lineWidth = .14 * r;
    for (let i = -1; i <= 1; i++) for (const s of [1, -1]) {
      const sw = Math.sin(t * 5 + i * 2 + (s > 0 ? 0 : Math.PI)) * .2;
      g.beginPath(); g.moveTo(i * .5 * r, .7 * r * s); g.lineTo((i * .5 + sw) * r, 1.25 * r * s); g.stroke();
    }
    ell(g, 0, 0, 1.1 * r, .9 * r); g.fillStyle = shell; g.fill(); g.strokeStyle = col; g.lineWidth = .08 * r; g.stroke();
    for (const px of [-.55, -.15, .25]) { g.beginPath(); g.ellipse(px * r, 0, .3 * r, .85 * r, 0, -1.4, 1.4); g.stroke(); }
    g.lineWidth = .16 * r; g.strokeStyle = '#d8c0c8';
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(.9 * r, .3 * r * s); g.quadraticCurveTo(1.45 * r, .5 * r * s, 1.5 * r, .1 * r * s); g.stroke(); }
    for (let i = -2; i <= 2; i++) dot(g, .82 * r, i * .14 * r, .05 * r, col);
    // front energy shield
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = (o.alpha ?? 1) * (.55 + .2 * Math.sin(t * 8)); g.strokeStyle = col; g.lineWidth = .22 * r;
    g.beginPath(); g.arc(0, 0, 1.55 * r, -1.05, 1.05); g.stroke();
    g.globalAlpha *= .4; g.lineWidth = .6 * r; g.beginPath(); g.arc(0, 0, 1.55 * r, -1.05, 1.05); g.stroke();
    g.globalCompositeOperation = 'source-over';
  } else if (type === 'cloaker') {
    const fl = Math.sin(t * 4) * .15;
    g.fillStyle = shell; g.strokeStyle = col; g.lineWidth = .08 * r;
    g.beginPath(); g.moveTo(r, 0);
    g.bezierCurveTo(.4 * r, -.6 * r, -.1 * r, -(1.3 + fl) * r, -.4 * r, -(1.35 + fl) * r);
    g.quadraticCurveTo(-.3 * r, -.4 * r, -.8 * r, 0);
    g.quadraticCurveTo(-.3 * r, .4 * r, -.4 * r, (1.35 + fl) * r);
    g.bezierCurveTo(-.1 * r, (1.3 + fl) * r, .4 * r, .6 * r, r, 0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-.8 * r, 0); g.quadraticCurveTo(-1.4 * r, Math.sin(t * 5) * .3 * r, -1.9 * r, 0); g.stroke();
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) dot(g, (-.1 - i * .18) * r, (.35 + i * .25) * r * s, .07 * r, col);
    dot(g, .55 * r, 0, .12 * r, '#ffffff');
  } else if (type === 'medic') {
    g.strokeStyle = col; g.lineWidth = .1 * r; g.globalAlpha *= .75;
    for (let i = 0; i < 5; i++) {
      const yy = (i - 2) * .3 * r; g.beginPath(); g.moveTo(-.5 * r, yy);
      for (let k = 1; k <= 4; k++) g.lineTo((-.5 - k * .35) * r, yy + Math.sin(t * 5 + k + i) * .15 * r);
      g.stroke();
    }
    g.globalAlpha = o.alpha ?? 1;
    const bg = g.createRadialGradient(0, 0, 0, 0, 0, r);
    bg.addColorStop(0, '#2fe8b8'); bg.addColorStop(.5, '#0e5048'); bg.addColorStop(1, '#0a1e22');
    dot(g, 0, 0, .95 * r, null); g.fillStyle = bg; g.fill(); g.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * .35 * r, Math.sin(a) * .35 * r); g.lineTo(Math.cos(a) * .9 * r, Math.sin(a) * .9 * r); g.stroke(); }
    const p = .25 + .06 * Math.sin(t * 6);
    g.fillStyle = '#eafff8'; g.fillRect(-p * r, -.08 * r, p * 2 * r, .16 * r); g.fillRect(-.08 * r, -p * r, .16 * r, p * 2 * r);
    g.globalAlpha = (o.alpha ?? 1) * (.4 + .3 * Math.sin(t * 3)); g.beginPath(); g.arc(0, 0, r * (1.15 + .1 * Math.sin(t * 3)), 0, TAU); g.stroke();
  } else if (type === 'titan') {
    const ph = o.phase || 1;
    g.strokeStyle = '#4a1020'; g.lineWidth = .1 * r;
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) {
      const sw = Math.sin(t * 3 + i) * .12; g.beginPath(); g.moveTo((-.5 + i * .3) * r, .6 * r * s);
      g.quadraticCurveTo((-.4 + i * .3 + sw) * r, 1.15 * r * s, (-.7 + i * .3) * r, 1.3 * r * s); g.stroke();
    }
    g.fillStyle = shell; g.strokeStyle = col; g.lineWidth = .05 * r;
    for (const s of [1, -1]) {
      const op = .15 + Math.sin(t * 2.5) * .1;
      g.beginPath(); g.moveTo(.6 * r, .45 * r * s); g.quadraticCurveTo(1.35 * r, .85 * r * s, 1.55 * r, (.25 + op) * r * s);
      g.lineTo(1.2 * r, (.35 + op * .5) * r * s); g.quadraticCurveTo(1.0 * r, .55 * r * s, .7 * r, .3 * r * s); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(.95 * r, .32 * r * s); g.quadraticCurveTo(1.4 * r, .2 * r * s, 1.5 * r, (.05 - op * .3) * r * s); g.lineTo(1.25 * r, .2 * r * s); g.closePath(); g.fill(); g.stroke();
    }
    ell(g, 0, 0, 1.05 * r, .85 * r); g.fillStyle = shell; g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 1.0 * r, Math.sin(a) * .8 * r); g.lineTo(Math.cos(a) * 1.2 * r, Math.sin(a) * .98 * r); g.stroke(); }
    for (const px of [-.6, -.25, .1]) { g.beginPath(); g.ellipse(px * r, 0, .28 * r, .78 * r, 0, -1.35, 1.35); g.stroke(); }
    const core = (.22 + ph * .05 + .04 * Math.sin(t * (4 + ph * 3))) * r;
    glow(g, -.1 * r, 0, core * 2.5, col, .5); dot(g, -.1 * r, 0, core, col); dot(g, -.1 * r, 0, core * .45, '#ffffff');
    for (let i = -2; i <= 2; i++) dot(g, .62 * r, i * .13 * r, .045 * r * (i ? 1 : 1.5), ph >= 2 ? '#ffffff' : col);
    if (ph >= 3) {
      g.strokeStyle = '#ffd0d8'; g.lineWidth = .03 * r;
      for (let i = 0; i < 6; i++) { const a = i * 1.1; g.beginPath(); g.moveTo(-.1 * r, 0); g.lineTo(Math.cos(a) * .5 * r, Math.sin(a) * .45 * r); g.lineTo(Math.cos(a + .3) * .8 * r, Math.sin(a + .3) * .65 * r); g.stroke(); }
    }
  }
  if (o.flash > 0) { g.globalAlpha = .7; dot(g, 0, 0, r * (type === 'titan' ? 1 : 1.05), '#ffffff'); }
  g.restore();
}

// Alien Tech: a glowing green alien crystal
function drawTechVec(g, x, y, t, s = 1) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2 + x) * .3); g.scale(s, s);
  glow(g, 0, 0, 16, '#6dff5c', .35 + .15 * Math.sin(t * 6 + x));
  g.fillStyle = '#1d5a1a'; g.strokeStyle = '#b6ff9c'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, -10); g.lineTo(6, -3); g.lineTo(5, 7); g.lineTo(-2, 9); g.lineTo(-7, 3); g.lineTo(-5, -5); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#6dff5c'; g.beginPath(); g.moveTo(0, -10); g.lineTo(6, -3); g.lineTo(0, 1); g.lineTo(-5, -5); g.closePath(); g.fill();
  g.restore();
}
// Power-up capsule
function drawPUVec(g, k, x, y, t) {
  const P = POWERUPS[k];
  g.save(); g.translate(x, y);
  glow(g, 0, 0, 20, P.col, .3 + .15 * Math.sin(t * 5));
  g.rotate(t * 1.5); g.fillStyle = '#0a1020'; g.strokeStyle = P.col; g.lineWidth = 2.5;
  g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); } g.closePath(); g.fill(); g.stroke();
  g.rotate(-t * 1.5);
  g.fillStyle = P.col; g.font = '700 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.glyph, 0, 1);
  g.restore();
}
const FONT = '"Chakra Petch", system-ui, sans-serif';

// ================= Sprites (Gemini art) =================
// Painted sprites replace the vector art once loaded; the *Vec functions above stay as the fallback.
// Every sprite is a square PNG, artwork centred and pointing UP.
const SPR = {};
const ALIEN_FILE = {spawn: 'spawnling'};
// How big each sprite is drawn, as a multiple of the ship unit (u) or alien radius (r)
const SHIP_DRAW = 3.0;
const ALIEN_DRAW = {stinger: 3.9, drone: 3.5, splitter: 3.2, spawn: 3.6, juggernaut: 3.3, cloaker: 3.9, medic: 3.2, titan: 3.4};
const BG_FILES = ['background_darknavy_purple', 'background_darknavy_threatening_grey', 'background_darknavy_red_orange'];

function loadSprite(name, file, white) {
  const img = new Image(), s = {img, ok: false, white: null};
  img.onload = () => {
    s.ok = true;
    if (white) { // white silhouette used for the hit flash
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
      s.white = c;
    }
  };
  img.src = 'assets/' + file;
  SPR[name] = s;
}
(function loadAll() {
  for (const id of Object.keys(SHIPS)) for (let t = 0; t < 4; t++) loadSprite(`ship_${id}_${t}`, `ship_${id}_t${t}.png`, true);
  for (const k of Object.keys(ALIENS)) loadSprite('alien_' + k, `alien_${ALIEN_FILE[k] || k}.png`, true);
  loadSprite('tech', 'item_alien_tech.png'); loadSprite('capsule', 'item_powerup_capsule.png');
  BG_FILES.forEach(f => loadSprite(f, f + '.jpg'));
})();
function spr(name) { const s = SPR[name]; return s && s.ok ? s : null; }

function blitSprite(g, s, side, flash) {
  g.drawImage(s.img, -side / 2, -side / 2, side, side);
  if (flash > 0 && s.white) { g.globalAlpha *= .65; g.drawImage(s.white, -side / 2, -side / 2, side, side); }
}

function drawShip(g, id, tier, x, y, ang, scale = 1, o = {}) {
  const s = spr(`ship_${id}_${tier}`);
  if (!s) return drawShipVec(g, id, tier, x, y, ang, scale, o);
  const col = SHIPS[id].col, u = SHIPS[id].r * TIER_SIZE[tier] * scale;
  const t = o.t ?? performance.now() / 1000, alpha = o.alpha ?? 1;
  g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.globalAlpha = alpha;
  // team glow under the hull so our ships read against the aliens, brighter at higher tiers
  glow(g, 0, 0, u * (1.35 + tier * .08), col, .1 + tier * .04);
  // engine flicker behind the ship
  const fl = .75 + .25 * Math.sin(t * 43 + x * .1) * (o.thrust ?? 1);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * .55; g.fillStyle = col;
  ell(g, 0, (1.15 + .25 * fl) * u, .2 * u, .4 * u * fl); g.fill(); g.restore();
  blitSprite(g, s, u * SHIP_DRAW, o.flash);
  g.restore();
}

function drawAlien(g, type, x, y, ang, r, t, o = {}) {
  const s = spr('alien_' + type);
  if (!s) return drawAlienVec(g, type, x, y, ang, r, t, o);
  const col = o.col || ALIENS[type].col, a0 = o.alpha ?? 1, ch = o.charge || 0;
  g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2); g.globalAlpha = a0;
  const breathe = 1 + .03 * Math.sin(t * 4 + x * .05);
  glow(g, 0, 0, r * 1.5, col, .1 + ch * .5);
  if (type === 'titan' && (o.phase || 1) >= 2) glow(g, 0, 0, r * 1.7, '#ff2a4a', .12 + .08 * Math.sin(t * 6) + ((o.phase || 1) - 2) * .1);
  blitSprite(g, s, r * ALIEN_DRAW[type] * breathe, o.flash);
  g.globalAlpha = a0;
  if (type === 'drone' && ch > 0) { glow(g, 0, -.4 * r, r * (.6 + ch), '#ff2a4a', .7); dot(g, 0, -.4 * r, (.2 + ch * .15) * r, '#ff2a4a'); }
  if (type === 'juggernaut') { // pulsing front shield so the blocked side is obvious
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = col;
    g.globalAlpha = a0 * (.3 + .15 * Math.sin(t * 8)); g.lineWidth = .18 * r;
    g.beginPath(); g.arc(0, 0, 1.6 * r, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05); g.stroke();
  }
  if (type === 'medic') {
    g.strokeStyle = col; g.lineWidth = .08 * r; g.globalAlpha = a0 * (.35 + .25 * Math.sin(t * 3));
    g.beginPath(); g.arc(0, 0, r * (1.35 + .1 * Math.sin(t * 3)), 0, TAU); g.stroke();
  }
  g.restore();
}

function drawTech(g, x, y, t, s = 1) {
  const sp = spr('tech');
  if (!sp) return drawTechVec(g, x, y, t, s);
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 2 + x) * .25); g.scale(s, s);
  glow(g, 0, 0, 17, '#6dff5c', .3 + .15 * Math.sin(t * 6 + x));
  g.drawImage(sp.img, -14, -14, 28, 28);
  g.restore();
}

function drawPU(g, k, x, y, t) {
  const sp = spr('capsule');
  if (!sp) return drawPUVec(g, k, x, y, t);
  const P = POWERUPS[k];
  g.save(); g.translate(x, y);
  glow(g, 0, 0, 22, P.col, .3 + .15 * Math.sin(t * 5));
  g.save(); g.rotate(Math.sin(t * 1.5) * .3); g.drawImage(sp.img, -17, -17, 34, 34); g.restore();
  dot(g, 0, 0, 10.5, P.col);
  g.fillStyle = '#0a1020'; g.font = '700 12px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.glyph, 0, 1);
  g.restore();
}

// Painted nebula background, mirror-tiled vertically and scrolling slowly
function bgFor(st) {
  if (!st || st.mode !== 'level') return BG_FILES[st ? 1 : 2];
  if (isBossLevel(st.level)) return BG_FILES[2];
  return BG_FILES[Math.floor((st.level - 1) / 5) % 2];
}
function drawBGImage(g, name, t) {
  const s = spr(name); if (!s) return false;
  const th = W * s.img.height / s.img.width, off = (t * 9) % (th * 2);
  for (let y = off - th * 2, i = 0; y < H; y += th, i++) {
    if (i % 2) { g.save(); g.translate(0, y + th); g.scale(1, -1); g.drawImage(s.img, 0, 0, W, th); g.restore(); }
    else g.drawImage(s.img, 0, y, W, th);
  }
  return true;
}
