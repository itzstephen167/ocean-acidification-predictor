(function () {
  'use strict';
  const D = window.OCEAN_DATA, M = window.OceanModel, { PRESETS, YEAR0, YEAR1 } = window.OceanSite;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  const hist = D.projections.low.filter((r) => r.phase === 'historical');
  const SCN_DESC = {
    low: D.meta.scenarios.low, intermediate: D.meta.scenarios.intermediate,
    high: D.meta.scenarios.high, very_high: D.meta.scenarios.very_high,
  };
  // Typical surface values, rounded: a starting point for the dials, not measurements of any one place.
  const REGIONS = {
    open: { ta: 2300, temp: 18, note: 'The model default: a mid-latitude open-ocean surface.' },
    polar: { ta: 2280, temp: 1, note: 'Cold water holds more CO₂, so polar seas start lower and reach corrosive levels first.' },
    tropical: { ta: 2350, temp: 28, note: 'Warm, salty, high-alkalinity water: the best-buffered surface, but home to most coral reefs.' },
    upwelling: { ta: 2230, temp: 12, note: 'Cool, lower-alkalinity water. The model keeps the surface in balance with the air, so it leaves out the CO₂-rich deep water that upwelling brings up and makes real upwelling zones more acidic still.' },
  };

  const state = { scenario: 'intermediate', co2_50: 485, co2_100: 600, ta: 2300, temp: 18, warm: 0, year: 2025, unit: 'ph' };
  const TODAY = 2025; // where the observed record ends and the projection starts
  const defaultParams = () => state.ta === 2300 && state.temp === 18 && state.warm === 0;

  /* ---------- series ---------- */
  const cache = new Map();
  function getRows(fine) {
    if (state.scenario !== 'custom' && defaultParams()) return D.projections[state.scenario];
    const anchors = state.scenario === 'custom' ? { 2050: state.co2_50, 2100: state.co2_100 } : PRESETS[state.scenario].anchors;
    const n = fine ? 200 : 60;
    const key = [state.scenario, state.co2_50, state.co2_100, state.ta, state.temp, state.warm, n].join('|');
    if (!cache.has(key)) {
      if (cache.size > 40) cache.clear();
      cache.set(key, M.project(hist, anchors, { ta: state.ta, temp: state.temp, warming: state.warm }, { nMc: n }));
    }
    return cache.get(key);
  }

  /* ---------- colour from pH ---------- */
  const STOPS = [[8.18, [18, 150, 182], [4, 40, 70]], [8.0, [28, 150, 160], [5, 42, 62]], [7.85, [96, 160, 110], [14, 52, 52]], [7.68, [196, 150, 62], [44, 40, 24]]];
  function waterColors(ph) {
    let a = STOPS[0], b = STOPS[STOPS.length - 1];
    for (let i = 0; i < STOPS.length - 1; i++) if (ph <= STOPS[i][0] && ph >= STOPS[i + 1][0]) { a = STOPS[i]; b = STOPS[i + 1]; break; }
    if (ph > STOPS[0][0]) b = a; if (ph < STOPS[STOPS.length - 1][0]) a = b;
    const t = a === b ? 0 : (a[0] - ph) / (a[0] - b[0]);
    const mix = (i) => a[i].map((v, k) => Math.round(lerp(v, b[i][k], t)));
    return { top: mix(1), bot: mix(2) };
  }
  const rgb = (c, al) => `rgba(${c[0]},${c[1]},${c[2]},${al == null ? 1 : al})`;

  /* ---------- tiny seeded rng ---------- */
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ================= SHELL ================= */
  // A photo of a shell (generated with Higgsfield, background removed) that dissolves as Ω falls.
  // Until it loads, or where the browser won't let the page read its pixels (file://), a drawn spiral stands in.
  const shellCache = new Map(), SHELL_PX = 400;
  const shellImg = new Image();
  let shellPts = null, shellRim = null;   // opaque pixels, and those on the outline, sampled every 3 px
  shellImg.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = SHELL_PX;
      const x = c.getContext('2d'); x.drawImage(shellImg, 0, 0, SHELL_PX, SHELL_PX);
      const a = x.getImageData(0, 0, SHELL_PX, SHELL_PX).data, at = (px, py) => a[(py * SHELL_PX + px) * 4 + 3];
      const pts = [], rim = [];
      for (let py = 3; py < SHELL_PX - 3; py += 3) for (let px = 3; px < SHELL_PX - 3; px += 3) {
        if (at(px, py) < 200) continue;
        pts.push([px, py]);
        if (at(px - 3, py) < 40 || at(px + 3, py) < 40 || at(px, py - 3) < 40 || at(px, py + 3) < 40) rim.push([px, py]);
      }
      shellPts = pts; shellRim = rim; shellCache.clear();
    } catch (e) { /* keep the drawn spiral */ }
  };
  shellImg.src = 'assets/shell.webp';

  function shellCanvas(integrity) {
    const key = Math.round(integrity * 40);
    if (shellCache.has(key)) return shellCache.get(key);
    const S = SHELL_PX, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), I = key / 40, R = rng(7);
    let pit, bite;   // random spots for pits inside the shell and for bites out of its outline
    if (shellPts) {
      x.drawImage(shellImg, 0, 0, S, S);
      pit = () => shellPts[Math.floor(R() * shellPts.length)];
      bite = () => shellRim[Math.floor(R() * shellRim.length)];
    } else {
      const cx = 200, cy = 200, pts = [];
      for (let th = 0; th < 5 * Math.PI; th += 0.04) { const r = 4.5 * Math.exp(0.2 * th); pts.push([cx + r * Math.cos(th), cy + r * Math.sin(th), r * 0.52, th]); }
      pts.forEach(([px, py, w, th], i) => {
        const g = x.createRadialGradient(px - w * 0.3, py - w * 0.3, w * 0.1, px, py, w);
        g.addColorStop(0, '#fff7ee'); g.addColorStop(0.6, '#ecd9c6'); g.addColorStop(1, '#c9a98d');
        x.beginPath(); x.arc(px, py, w, 0, 6.283); x.fillStyle = g; x.fill();
        if (i % 5 === 0) { x.strokeStyle = 'rgba(120,80,50,.28)'; x.lineWidth = 1; x.stroke(); }
      });
      pit = () => { const p = pts[Math.floor(R() * pts.length)], a = R() * 6.283, d = R() * p[2] * 0.95; return [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d]; };
      bite = () => { const p = pts[Math.floor(R() * pts.length)], a = R() * 6.283; return [p[0] + Math.cos(a) * p[2], p[1] + Math.sin(a) * p[2]]; };
    }
    // corrosion: the shell loses its sheen and takes on a dull tint
    x.globalCompositeOperation = 'source-atop';
    if (shellPts) { x.fillStyle = `rgba(170,165,150,${(1 - I) * 0.22})`; x.fillRect(0, 0, S, S); }
    x.fillStyle = `rgba(110,90,40,${(1 - I) * (shellPts ? 0.3 : 0.45)})`; x.fillRect(0, 0, S, S);
    // pits and eroded rim
    x.globalCompositeOperation = 'destination-out';
    const holes = Math.floor((1 - I) * (1 - I) * 160 + (1 - I) * 40);
    for (let h = 0; h < holes; h++) {
      const [px, py] = pit(), rad = 1.5 + R() * (2 + (1 - I) * 7);
      x.beginPath(); x.arc(px, py, rad, 0, 6.283); x.fill();
    }
    for (let h = 0; h < (1 - I) * 160; h++) {
      const [px, py] = bite();
      x.beginPath(); x.arc(px, py, 1 + R() * (1 + (1 - I) * 6), 0, 6.283); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    shellCache.set(key, c); if (shellCache.size > 60) shellCache.delete(shellCache.keys().next().value);
    return c;
  }
  const integrityOf = (om) => clamp((om - 1) / (3.4 - 1), 0, 1);
  const shellText = (i) => i > 0.8 ? 'Shell: healthy' : i > 0.55 ? 'Shell: slightly pitted' : i > 0.3 ? 'Shell: thinning and pitted' : 'Shell: heavily corroded';

  /* ================= TANK ================= */
  const tank = $('tank'), tctx = tank.getContext('2d');
  let tw = 0, th = 0, tankVisible = false;
  const view = { ph: 8.175, co2: 285, integ: 1 };
  const target = { ph: 8.175, co2: 285, integ: 1 };
  const molecules = [], ambient = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, s: 0.01 + Math.random() * 0.03, p: Math.random() * 6 }));
  function sizeTank() { const r = tank.getBoundingClientRect(), d = dpr(); tw = r.width; th = r.height; tank.width = tw * d; tank.height = th * d; tctx.setTransform(d, 0, 0, d, 0, 0); }
  new ResizeObserver(sizeTank).observe(tank); sizeTank();
  new IntersectionObserver((e) => { tankVisible = e[0].isIntersecting; }, { threshold: 0 }).observe(tank);
  let lastT = 0;
  function drawTank(t) {
    requestAnimationFrame(drawTank);
    if (!tankVisible || !tw) { lastT = t; return; }
    const dt = Math.min((t - lastT) / 16.7, 3); lastT = t;
    const k = 1 - Math.pow(0.001, dt / 60);
    view.ph += (target.ph - view.ph) * k; view.co2 += (target.co2 - view.co2) * k; view.integ += (target.integ - view.integ) * k;
    const c = waterColors(view.ph), surf = th * 0.14, sp = reduced ? 0 : 1;

    // sky
    const sky = tctx.createLinearGradient(0, 0, 0, surf);
    sky.addColorStop(0, '#0b1c2c'); sky.addColorStop(1, rgb(c.top.map((v) => v * 0.55 + 30)));
    tctx.fillStyle = sky; tctx.fillRect(0, 0, tw, th);
    // water body
    const wg = tctx.createLinearGradient(0, surf, 0, th);
    wg.addColorStop(0, rgb(c.top)); wg.addColorStop(1, rgb(c.bot));
    tctx.beginPath(); tctx.moveTo(0, th);
    for (let x = 0; x <= tw; x += 6) tctx.lineTo(x, surf + Math.sin(x * 0.02 + t * 0.002 * sp) * 4 + Math.sin(x * 0.045 - t * 0.003 * sp) * 2);
    tctx.lineTo(tw, th); tctx.closePath(); tctx.fillStyle = wg; tctx.fill();
    // rays
    for (let i = 0; i < 4; i++) {
      const x = tw * (0.15 + i * 0.24) + Math.sin(t / 2600 * sp + i * 2) * 30, rg = tctx.createLinearGradient(x, surf, x, th * 0.8);
      rg.addColorStop(0, 'rgba(255,255,240,.14)'); rg.addColorStop(1, 'transparent');
      tctx.fillStyle = rg; tctx.beginPath(); tctx.moveTo(x - 10, surf); tctx.lineTo(x + 24, surf); tctx.lineTo(x + 90, th * 0.8); tctx.lineTo(x - 70, th * 0.8); tctx.fill();
    }
    // ambient bubbles
    for (const b of ambient) {
      b.y -= b.s * 0.01 * dt * sp; if (b.y < surf / th) { b.y = 1.02; b.x = Math.random(); }
      tctx.beginPath(); tctx.arc((b.x + Math.sin(t / 900 + b.p) * 0.012) * tw, b.y * th, b.r, 0, 6.283); tctx.strokeStyle = 'rgba(235,255,255,.28)'; tctx.stroke();
    }
    // CO2 molecules diffusing in
    const want = clamp((view.co2 - 270) / 10, 0, 110);
    if (molecules.length < want && Math.random() < 0.6 * dt) molecules.push({ x: Math.random() * tw, y: surf, vx: (Math.random() - 0.5) * 0.4, vy: 0.3 + Math.random() * 0.6, life: 1, r: 3 + Math.random() * 2 });
    for (let i = molecules.length - 1; i >= 0; i--) {
      const m = molecules[i]; m.x += (m.vx + Math.sin(t / 400 + i) * 0.2) * dt * sp; m.y += m.vy * dt * sp; m.life -= 0.0028 * dt * sp;
      if (m.life <= 0 || m.y > th) { molecules.splice(i, 1); continue; }
      tctx.fillStyle = `rgba(255,122,89,${m.life * 0.85})`; tctx.beginPath(); tctx.arc(m.x, m.y, m.r, 0, 6.283); tctx.fill();
      tctx.fillStyle = `rgba(255,214,200,${m.life * 0.7})`; tctx.beginPath(); tctx.arc(m.x - m.r * 1.1, m.y + m.r * 0.4, m.r * 0.6, 0, 6.283); tctx.arc(m.x + m.r * 1.1, m.y + m.r * 0.4, m.r * 0.6, 0, 6.283); tctx.fill();
    }
    // sea floor
    const fl = tctx.createLinearGradient(0, th * 0.86, 0, th);
    fl.addColorStop(0, rgb(c.bot.map((v) => v * 0.8 + 18))); fl.addColorStop(1, rgb(c.bot.map((v) => v * 0.4)));
    tctx.beginPath(); tctx.moveTo(0, th);
    for (let x = 0; x <= tw; x += 10) tctx.lineTo(x, th * 0.9 + Math.sin(x * 0.012) * 9 + Math.sin(x * 0.03 + 1) * 4);
    tctx.lineTo(tw, th); tctx.fillStyle = fl; tctx.fill();
    // shell (pteropod-like) bobbing mid-water
    const sc = Math.min(tw, th) / 400 * 0.6, bob = Math.sin(t / 1100 * sp) * 8;
        tctx.save(); tctx.translate(tw * 0.5, th * 0.55 + bob); tctx.rotate(Math.sin(t / 1700 * sp) * 0.06 - 0.35); tctx.translate(-200 * sc, -200 * sc);
    tctx.shadowColor = 'rgba(0,0,0,.35)'; tctx.shadowBlur = 24;
    tctx.drawImage(shellCanvas(view.integ), 0, 0, 400 * sc, 400 * sc); tctx.restore();
    // acid shimmer overlay when low pH
    const sour = clamp((8.0 - view.ph) / 0.35, 0, 1);
    if (sour > 0) { tctx.fillStyle = `rgba(240,180,60,${sour * 0.1})`; tctx.fillRect(0, surf, tw, th); }
  }
  requestAnimationFrame(drawTank);

  /* ================= CHARTS ================= */
  function setupChart(canvas) {
    const o = { canvas, ctx: canvas.getContext('2d'), w: 0, h: 0, draw: null };
    const size = () => { const r = canvas.getBoundingClientRect(), d = dpr(); o.w = r.width; o.h = r.height; canvas.width = r.width * d; canvas.height = r.height * d; o.ctx.setTransform(d, 0, 0, d, 0, 0); if (o.draw) o.draw(); };
    new ResizeObserver(size).observe(canvas);
    const scrub = (e) => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r); setYear(Math.round(YEAR0 + clamp(x, 0, 1) * (YEAR1 - YEAR0))); stopPlay(); };
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); scrub(e); canvas.onpointermove = scrub; });
    canvas.addEventListener('pointerup', () => { canvas.onpointermove = null; });
    return o;
  }
  const PAD = { l: 46, r: 16, t: 14, b: 26 };
  const chPh = setupChart($('chartPh')), chOm = setupChart($('chartOm'));

  // Chart colours come from CSS custom properties so the canvases follow dark mode.
  let C = {};
  const readColors = () => { const cs = getComputedStyle(document.documentElement); for (const k of ['grid', 'text', 'ghost', 'split', 'split-text', 'cursor', 'dot', 'tag']) C[k] = cs.getPropertyValue('--chart-' + k).trim(); };
  readColors();
  const recolour = () => { readColors(); chPh.draw && chPh.draw(); chOm.draw && chOm.draw(); };
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  window.addEventListener('themechange', recolour);
  // Printing switches to the light palette, so the charts are redrawn for paper and again afterwards.
  window.matchMedia('print').addEventListener('change', () => { readColors(); chPh.draw && chPh.draw(); chOm.draw && chOm.draw(); });

  function drawChart(ch, o) {
    const { ctx, w, h } = ch; if (!w) return;
    ctx.clearRect(0, 0, w, h);
    const pw = w - PAD.l - PAD.r, ph = h - PAD.t - PAD.b;
    const X = (y) => PAD.l + (y - YEAR0) / (YEAR1 - YEAR0) * pw, Y = (v) => PAD.t + (1 - (v - o.min) / (o.max - o.min)) * ph;
    ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    // grid
    ctx.strokeStyle = C.grid; ctx.fillStyle = C.text; ctx.lineWidth = 1; ctx.textAlign = 'right';
    for (let v = Math.ceil(o.min / o.step) * o.step; v <= o.max + 1e-9; v += o.step) { const y = Y(v); ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(w - PAD.r, y); ctx.stroke(); ctx.fillText(v.toFixed(o.dec), PAD.l - 8, y); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let y = 1850; y <= 2100; y += 50) ctx.fillText(y, X(y), h - PAD.b + 8);
    // reference line
    if (o.ref != null && o.ref > o.min && o.ref < o.max) {
      ctx.strokeStyle = '#e5484d'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(PAD.l, Y(o.ref)); ctx.lineTo(w - PAD.r, Y(o.ref)); ctx.stroke(); ctx.setLineDash([]);
    }
    // ghosts
    ctx.strokeStyle = C.ghost; ctx.lineWidth = 1.3;
    for (const g of o.ghosts) { ctx.beginPath(); g.forEach((r, i) => { const x = X(r.year), y = Y(r[o.key]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    // band
    ctx.beginPath(); o.rows.forEach((r, i) => { const x = X(r.year), y = Y(r[o.key + '_hi']); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    for (let i = o.rows.length - 1; i >= 0; i--) ctx.lineTo(X(o.rows[i].year), Y(o.rows[i][o.key + '_lo']));
    ctx.closePath(); ctx.fillStyle = 'rgba(106,76,245,.16)'; ctx.fill();
    // projection start
    const fx = X(2025); ctx.strokeStyle = C.split; ctx.beginPath(); ctx.moveTo(fx, PAD.t); ctx.lineTo(fx, h - PAD.b); ctx.stroke();
    ctx.fillStyle = C['split-text']; ctx.textBaseline = 'top'; ctx.textAlign = 'right'; ctx.fillText('observed', fx - 6, PAD.t + 2); ctx.textAlign = 'left'; ctx.fillText('projected', fx + 6, PAD.t + 2);
    // pinned settings: dashed as well as orange, so the lines differ without relying on colour
    if (o.pin) {
      ctx.strokeStyle = '#f2734f'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath();
      o.pin.forEach((r, i) => { const x = X(r.year), y = Y(r[o.key]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    }
    // line (gradient by pH/omega)
    ctx.strokeStyle = '#6a4cf5'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.beginPath();
    o.rows.forEach((r, i) => { const x = X(r.year), y = Y(r[o.key]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    // marker
    const r = o.rows[clamp(state.year - YEAR0, 0, o.rows.length - 1)], mx = X(r.year), my = Y(r[o.key]);
    ctx.strokeStyle = C.cursor; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, PAD.t); ctx.lineTo(mx, h - PAD.b); ctx.stroke();
    ctx.fillStyle = C.dot; ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#6a4cf5'; ctx.lineWidth = 2.5; ctx.stroke();
    const label = r[o.key].toFixed(o.dec + 1), tw2 = ctx.measureText(label).width + 14, lx = clamp(mx - tw2 / 2, PAD.l, w - PAD.r - tw2), ly = my < PAD.t + 50 ? my + 12 : my - 28;
    ctx.fillStyle = C.tag; ctx.beginPath(); ctx.roundRect(lx, ly, tw2, 20, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx + tw2 / 2, ly + 10.5);
  }
  function domain(rows, ghosts, key, padFrac, step) {
    let lo = Infinity, hi = -Infinity;
    for (const set of [rows, ...ghosts]) for (const r of set) { lo = Math.min(lo, r[key + '_lo'] ?? r[key], r[key]); hi = Math.max(hi, r[key + '_hi'] ?? r[key], r[key]); }
    const pad = (hi - lo) * padFrac;
    return { min: Math.floor((lo - pad) / step) * step, max: Math.ceil((hi + pad) / step) * step };
  }

  /* ================= ACIDITY UNITS ================= */
  // Acidity can be shown as pH or as the hydrogen-ion concentration pH stands for: [H⁺] = 10^−pH mol/kg,
  // shown in nmol/kg. A higher pH means fewer ions, so the band's ends swap over.
  const hOf = (ph) => Math.pow(10, 9 - ph);
  const hCache = new WeakMap();
  const hRows = (set) => {
    if (!hCache.has(set)) hCache.set(set, set.map((r) => ({ year: r.year, h: hOf(r.pH), h_lo: hOf(r.pH_hi), h_hi: hOf(r.pH_lo) })));
    return hCache.get(set);
  };

  /* ================= UPDATE ================= */
  let rows = D.projections.intermediate, fineTimer = 0, pinned = null;
  function render() {
    const ghosts = Object.keys(PRESETS).filter((s) => s !== state.scenario).map((s) => D.projections[s]);
    const asH = state.unit === 'h', acid = asH ? hRows(rows) : rows, acidGhosts = asH ? ghosts.map(hRows) : ghosts;
    const key = asH ? 'h' : 'pH', step = asH ? 2 : 0.1;
    const pin = pinned && pinned.rows, acidPin = pin && asH ? hRows(pin) : pin;
    const dp = domain(acid, pin ? [...acidGhosts, acidPin] : acidGhosts, key, 0.05, step), dom = domain(rows, pin ? [...ghosts, pin] : ghosts, 'omega_arag', 0.06, 0.5);
    chPh.draw = () => drawChart(chPh, { rows: acid, ghosts: acidGhosts, pin: acidPin, key, dec: asH ? 0 : 2, step, min: dp.min, max: dp.max });
    chOm.draw = () => drawChart(chOm, { rows, ghosts, pin, key: 'omega_arag', dec: 1, step: 0.5, min: Math.min(dom.min, 0.5), max: dom.max, ref: 1 });
    chPh.draw(); chOm.draw();
    readout();
  }
  function readout() {
    const r = rows[clamp(state.year - YEAR0, 0, rows.length - 1)];
    const asH = state.unit === 'h';
    $('hudYear').textContent = r.year; $('hudPh').textContent = asH ? hOf(r.pH).toFixed(1) : r.pH.toFixed(2);
    $('cCo2').textContent = Math.round(r.co2_ppm);
    $('cAcid').textContent = '+' + r.acidity_change_pct.toFixed(0) + '%';
    $('cOmega').textContent = r.omega_arag.toFixed(2);
    const dH = hOf(r.pH) - hOf(rows[0].pH);
    $('cDelta').textContent = asH ? (dH >= 0 ? '+' : '−') + Math.abs(dH).toFixed(2) : (r.pH - rows[0].pH).toFixed(3).replace('-', '−');
    target.ph = r.pH; target.co2 = r.co2_ppm; target.integ = integrityOf(r.omega_arag);
    $('shellStatus').textContent = shellText(target.integ);
    $('whatChanged').textContent = whatChanged(r, rows[TODAY - YEAR0]);
    $('yearRange').value = r.year;
    if ($('dataTableBox').open) dataTable();
    sensitivity();
    comparePin();
    chPh.draw && chPh.draw(); chOm.draw && chOm.draw();
    saveUrlSoon();
  }

  /* ================= SENSITIVITY ================= */
  // Re-run the central model (no uncertainty ensemble) once per dial with that dial turned up one step,
  // and compare pH in the chosen year with the same run at the current settings. Runs are cached per
  // set of dials, so moving the year only reads them.
  const SENS = [
    { key: 'co2_50', label: 'CO₂ in 2050', step: 50, unit: ' ppm' },
    { key: 'co2_100', label: 'CO₂ in 2100', step: 100, unit: ' ppm' },
    { key: 'ta', label: 'Total alkalinity', step: 100, unit: ' µmol/kg' },
    { key: 'temp', label: 'Sea temperature', step: 2, unit: ' °C' },
    { key: 'warm', label: 'Warming after 2025', step: 0.1, unit: ' °C/decade' },
  ];
  let sensKey = '', sensRuns = null;
  function sensitivityRuns() {
    const key = [state.scenario, state.co2_50, state.co2_100, state.ta, state.temp, state.warm].join('|');
    if (key === sensKey) return sensRuns;
    const base = state.scenario === 'custom' ? { 2050: state.co2_50, 2100: state.co2_100 } : PRESETS[state.scenario].anchors;
    const run = (over) => {
      const s = Object.assign({}, state, over), anchors = Object.assign({}, base);
      if ('co2_50' in over) anchors[2050] = s.co2_50;
      if ('co2_100' in over) anchors[2100] = s.co2_100;
      return M.project(hist, anchors, { ta: s.ta, temp: s.temp, warming: s.warm }, { nMc: 0 });
    };
    sensRuns = { base: run({}), dials: SENS.map((d) => run({ [d.key]: +(state[d.key] + d.step).toFixed(2) })) };
    sensKey = key;
    return sensRuns;
  }
  function sensitivity() {
    const runs = sensitivityRuns(), i = clamp(state.year - YEAR0, 0, runs.base.length - 1), ph0 = runs.base[i].pH;
    const deltas = runs.dials.map((r) => r[i].pH - ph0);
    const scale = Math.max(0.02, ...deltas.map(Math.abs));   // the longest bar fills half the track; tiny effects stay tiny
    $('sensTitle').textContent = `What moves pH in ${state.year}?`;
    $('sensRows').innerHTML = SENS.map((d, k) => {
      const v = deltas[k], w = Math.abs(v) / scale * 50, txt = Math.abs(v) < 0.0005 ? '0.000' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(3);
      return `<li><span>${d.label} +${d.step}${d.unit}</span><span class="sens-bar" aria-hidden="true"><i class="${v > 0 ? 'up' : ''}" style="left:${v > 0 ? 50 : 50 - w}%;width:${w}%"></i></span><span class="sens-v">${txt}</span></li>`;
    }).join('');
    $('sensNote').textContent = state.year <= TODAY
      ? `${state.year} is in the observed record, so the CO₂ dials and future warming don't change it. Move past ${TODAY} to see them.`
      : 'Changes are in pH units. A drop of 0.1 means about 26% more hydrogen ions.' +
        // The path is a smooth curve through fixed anchor years, so a higher 2050 point flattens the climb after it.
        (state.year > 2050 && deltas[0] > 0.0005 ? ' A higher 2050 value with the later points unchanged makes CO₂ rise more slowly afterwards, so it can lift pH later on.' : '');
  }
  /* ================= PINNED SETTINGS ================= */
  // A copy of the settings and their projection, held while the page is open, to compare with the current ones.
  const pathText = (s) => s.scenario === 'custom' ? `Custom (${s.co2_50} ppm in 2050, ${s.co2_100} in 2100)` : PRESETS[s.scenario].label;
  function comparePin() {
    $('pinBox').hidden = !pinned;
    document.querySelectorAll('.pin-key').forEach((k) => { k.hidden = !pinned; });
    $('pinBtn').textContent = pinned ? 'Pin these instead' : 'Pin settings';
    if (!pinned) return;
    const s = pinned.settings, i = clamp(state.year - YEAR0, 0, rows.length - 1), a = pinned.rows[i], b = rows[i];
    // The difference is taken between the rounded values shown, so each row adds up.
    const num = (label, u, v, dec) => {
      const d = +(+v.toFixed(dec) - +u.toFixed(dec)).toFixed(dec);
      return [label, u.toFixed(dec), v.toFixed(dec), d === 0 ? 'same' : (d > 0 ? '+' : '−') + Math.abs(d).toFixed(dec)];
    };
    const was = pathText(s), now = pathText(state);
    $('pinTitle').textContent = `Pinned and current settings in ${b.year}`;
    $('pinRows').innerHTML = [
      ['Emissions path', was, now, was === now ? 'same' : 'changed'],
      num('Total alkalinity (µmol/kg)', s.ta, state.ta, 0),
      num('Sea temperature (°C)', s.temp, state.temp, 1),
      num('Warming after 2025 (°C/decade)', s.warm, state.warm, 2),
      num('Atmospheric CO₂ (ppm)', a.co2_ppm, b.co2_ppm, 0),
      num('Surface pH', a.pH, b.pH, 3),
      num('Hydrogen ions (nmol/kg)', hOf(a.pH), hOf(b.pH), 2),
      num('Aragonite Ω', a.omega_arag, b.omega_arag, 2),
    ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('');
  }
  $('pinBtn').addEventListener('click', () => { pinned = { settings: Object.assign({}, state), rows: getRows(true) }; render(); });
  $('unpinBtn').addEventListener('click', () => { pinned = null; render(); $('pinBtn').focus(); });

  /* "What changed?": one plain sentence comparing the chosen year with today on the same path and ocean settings */
  function whatChanged(r, now) {
    if (r.year === TODAY) return `Today (${TODAY}): CO₂ is ${Math.round(now.co2_ppm)} ppm, surface pH is ${now.pH.toFixed(2)} and aragonite Ω is ${now.omega_arag.toFixed(2)}. Move the year to compare.`;
    const past = r.year < TODAY, was = past ? 'was' : 'is';
    const dCo2 = Math.round(r.co2_ppm) - Math.round(now.co2_ppm), dPh = r.pH - now.pH;
    const co2 = dCo2 === 0 ? 'the same as today' : `${Math.abs(dCo2)} ppm ${dCo2 > 0 ? 'higher' : 'lower'} than today`;
    // pH is a log scale, so a pH difference becomes a ratio of hydrogen-ion concentrations.
    // Looking back, the comparison runs from that year to today; looking ahead, from today to that year.
    const drop = past ? dPh : -dPh, ratio = Math.pow(10, drop);
    const acid = ratio >= 1 ? `${Math.round((ratio - 1) * 100)}% more acidic` : `${Math.round((1 - ratio) * 100)}% less acidic`;
    const ph = Math.abs(dPh) < 0.005 ? `surface pH ${was} about the same`
      : `surface pH ${was} ${Math.abs(dPh).toFixed(2)} ${dPh < 0 ? 'lower' : 'higher'} (${past ? 'the sea is now about ' : 'about '}${acid})`;
    return `${past ? 'In' : 'By'} ${r.year}, CO₂ ${was} ${co2}, ${ph}, and aragonite Ω ${was} ${r.omega_arag.toFixed(2)} against ${now.omega_arag.toFixed(2)} today.`;
  }
  function setYear(y) { state.year = clamp(y, YEAR0, YEAR1); readout(); }

  /* data-table fallback: every tenth year plus the selected one, built only while open */
  function dataTable() {
    const scn = state.scenario === 'custom' ? 'Custom path' : PRESETS[state.scenario].label;
    $('dataCaption').textContent = `${scn}, every 10 years. The selected year (${state.year}) is highlighted.`;
    $('dataBody').innerHTML = rows.filter((r) => r.year % 10 === 0 || r.year === state.year).map((r) =>
      `<tr${r.year === state.year ? ' class="now" aria-current="true"' : ''}><td>${r.year}</td><td>${Math.round(r.co2_ppm)}</td><td>${r.pH.toFixed(3)}</td>` +
      `<td>${r.pH_lo.toFixed(3)}–${r.pH_hi.toFixed(3)}</td><td>${hOf(r.pH).toFixed(2)}</td><td>${r.omega_arag.toFixed(2)}</td></tr>`).join('');
  }
  $('dataTableBox').addEventListener('toggle', () => { if ($('dataTableBox').open) dataTable(); });

  function recompute(fine) { rows = getRows(fine); render(); }
  function syncUnit() {
    const asH = state.unit === 'h';
    document.querySelectorAll('#unitSeg button').forEach((b) => { const on = b.dataset.u === state.unit; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('phTitle').textContent = asH ? 'Hydrogen ions (H⁺)' : 'Surface pH';
    $('hudUnit').textContent = asH ? 'nmol/kg H⁺' : 'pH';
    $('deltaK').textContent = asH ? 'H⁺ change since 1850' : 'pH change since 1850';
    $('deltaU').textContent = asH ? 'nmol/kg' : 'pH units';
    $('chartPh').setAttribute('aria-label', (asH ? 'Line chart of the modelled hydrogen-ion concentration in surface seawater, in nanomoles per kilogram,' : 'Line chart of modelled global surface pH') + ' from 1850 to 2100. The same values are in the data table below the charts.');
  }
  document.querySelectorAll('#unitSeg button').forEach((b) => b.addEventListener('click', () => { state.unit = b.dataset.u; syncUnit(); render(); }));

  function syncDials() {
    syncUnit();
    $('sCo250').value = state.co2_50; $('sCo2100').value = state.co2_100; $('sTa').value = state.ta; $('sTemp').value = state.temp; $('sWarm').value = state.warm;
    $('oCo250').textContent = state.co2_50 + ' ppm'; $('oCo2100').textContent = state.co2_100 + ' ppm';
    $('oTa').textContent = state.ta + ' µmol/kg'; $('oTemp').textContent = state.temp.toFixed(1) + ' °C'; $('oWarm').textContent = '+' + state.warm.toFixed(2) + ' °C/decade';
    document.querySelectorAll('#scenarioSeg button').forEach((b) => { const on = b.dataset.s === state.scenario; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('customBtn').hidden = state.scenario !== 'custom';
    const region = Object.keys(REGIONS).find((k) => REGIONS[k].ta === state.ta && REGIONS[k].temp === state.temp);
    document.querySelectorAll('#regionSeg button').forEach((b) => { const on = b.dataset.r === region; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('regionNote').textContent = region ? REGIONS[region].note : 'Your own mix of alkalinity and temperature.';
    const mod = !defaultParams() ? ' · modified ocean: ' + [state.ta !== 2300 && `TA ${state.ta}`, state.temp !== 18 && `${state.temp} °C`, state.warm && `+${state.warm}/decade warming`].filter(Boolean).join(', ') : '';
    $('scnDesc').textContent = (state.scenario === 'custom' ? `Your own path: ${state.co2_50} ppm in 2050, ${state.co2_100} ppm in 2100.` : SCN_DESC[state.scenario]) + mod;
  }
  function pick(s) {
    stopPlay(); state.scenario = s;
    if (s !== 'custom') { state.co2_50 = PRESETS[s].anchors[2050]; state.co2_100 = PRESETS[s].anchors[2100]; }
    syncDials(); recompute(true);
  }
  document.querySelectorAll('#scenarioSeg button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.s)));

  const bindDial = (id, key, custom) => {
    const el = $(id);
    el.addEventListener('input', () => { state[key] = +el.value; if (custom) state.scenario = 'custom'; syncDials(); cancelAnimationFrame(fineTimer); fineTimer = requestAnimationFrame(() => recompute(false)); });
    el.addEventListener('change', () => recompute(true));
  };
  bindDial('sCo250', 'co2_50', true); bindDial('sCo2100', 'co2_100', true); bindDial('sTa', 'ta'); bindDial('sTemp', 'temp'); bindDial('sWarm', 'warm');
  document.querySelectorAll('#regionSeg button').forEach((b) => b.addEventListener('click', () => {
    const r = REGIONS[b.dataset.r]; state.ta = r.ta; state.temp = r.temp; syncDials(); recompute(true);
  }));
  $('resetBtn').addEventListener('click', () => { Object.assign(state, { ta: 2300, temp: 18, warm: 0 }); $('restoredNote').hidden = true; pick('intermediate'); });
  $('yearRange').addEventListener('input', (e) => { stopPlay(); setYear(+e.target.value); });

  /* play */
  let playing = 0;
  function stopPlay() { if (playing) { cancelAnimationFrame(playing); playing = 0; $('playBtn').textContent = 'Play'; } }
  function togglePlay() {
    if (playing) return stopPlay();
    if (state.year >= YEAR1) state.year = YEAR0;
    $('playBtn').textContent = 'Pause'; let last = performance.now(), acc = 0;
    const tick = (now) => { acc += now - last; last = now; while (acc > 45) { acc -= 45; state.year++; } if (state.year >= YEAR1) { setYear(YEAR1); return stopPlay(); } setYear(state.year); playing = requestAnimationFrame(tick); };
    playing = requestAnimationFrame(tick);
  }
  $('playBtn').addEventListener('click', togglePlay);

  /* keyboard: ← → move a year (Shift for ten), space plays; only while the explorer is on screen */
  const exploreOnScreen = () => { const r = $('explore').getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4; };
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !exploreOnScreen()) return;
    if (e.target.closest('input, select, textarea, [contenteditable]')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); stopPlay(); setYear(state.year + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1));
    } else if (e.key === ' ' && !e.target.closest('button, a, summary')) { e.preventDefault(); togglePlay(); }
  });

  /* ================= SHAREABLE LINKS ================= */
  // ?s=scenario&y=year, plus c50/c100 for a custom path, ta/t/w for a modified ocean and u=h for H⁺ units. Defaults are left out.
  const snap = (v, step, lo, hi) => +clamp(Math.round(v / step) * step, lo, hi).toFixed(2);
  function loadUrl(search) {
    const q = new URLSearchParams(search), num = (k) => { const v = parseFloat(q.get(k)); return Number.isFinite(v) ? v : null; };
    const s = q.get('s');
    if (PRESETS[s]) Object.assign(state, { scenario: s, co2_50: PRESETS[s].anchors[2050], co2_100: PRESETS[s].anchors[2100] });
    else if (s === 'custom' && num('c50') != null && num('c100') != null) Object.assign(state, { scenario: 'custom', co2_50: snap(num('c50'), 1, 400, 700), co2_100: snap(num('c100'), 1, 350, 1400) });
    if (num('ta') != null) state.ta = snap(num('ta'), 10, 1800, 2800);
    if (num('t') != null) state.temp = snap(num('t'), 0.5, 0, 32);
    if (num('w') != null) state.warm = snap(num('w'), 0.05, 0, 0.5);
    if (num('y') != null) state.year = snap(num('y'), 1, YEAR0, YEAR1);
    if (q.get('u') === 'h') state.unit = 'h';
  }
  function shareQuery() {
    const q = new URLSearchParams();
    if (state.scenario !== 'intermediate') q.set('s', state.scenario);
    if (state.scenario === 'custom') { q.set('c50', state.co2_50); q.set('c100', state.co2_100); }
    if (state.year !== 2025) q.set('y', state.year);
    if (state.ta !== 2300) q.set('ta', state.ta);
    if (state.temp !== 18) q.set('t', state.temp);
    if (state.warm) q.set('w', state.warm);
    if (state.unit === 'h') q.set('u', 'h');
    const qs = q.toString();
    return qs ? '?' + qs : '';
  }
  const shareUrl = () => location.pathname + shareQuery();

  // The last settings are also remembered on this device and come back on the next visit,
  // unless the link carries its own settings. Storage can be blocked, so it is best-effort.
  const STORE = 'sour-seas-explorer';
  const recall = () => { try { return localStorage.getItem(STORE); } catch (e) { return null; } };
  const remember = () => { try { localStorage.setItem(STORE, shareQuery()); } catch (e) {} };

  // Debounced so playing the timeline doesn't flood history.replaceState.
  let urlTimer = 0;
  function saveUrlSoon() { clearTimeout(urlTimer); urlTimer = setTimeout(() => { history.replaceState(null, '', shareUrl() + location.hash); remember(); }, 300); }
  $('shareBtn').addEventListener('click', () => {
    const b = $('shareBtn'), url = location.origin + shareUrl();
    const done = (msg) => { b.textContent = msg; setTimeout(() => { b.textContent = 'Copy link'; }, 1600); };
    // The address bar always holds the same link, so point there if the clipboard is blocked.
    history.replaceState(null, '', shareUrl() + location.hash);
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => done('Copied'), () => done('Use address bar'));
    else done('Use address bar');
  });

  /* ================= COPY SUMMARY ================= */
  // The readouts for the chosen year as plain text, with the settings and the link that reproduce them.
  function summaryText() {
    const r = rows[clamp(state.year - YEAR0, 0, rows.length - 1)], signed = (v, dec) => (+v.toFixed(dec) === 0 ? '' : v < 0 ? '−' : '+') + Math.abs(v).toFixed(dec);
    const scn = state.scenario === 'custom' ? `Custom path (${state.co2_50} ppm in 2050, ${state.co2_100} ppm in 2100)` : PRESETS[state.scenario].label;
    return [
      `Sour Seas ocean pH model: ${r.year}`,
      `Emissions path: ${scn}`,
      `Ocean: alkalinity ${state.ta} µmol/kg, ${state.temp} °C` + (state.warm ? `, warming ${state.warm} °C per decade after ${TODAY}` : ''),
      `Atmospheric CO₂: ${Math.round(r.co2_ppm)} ppm`,
      `Surface pH: ${r.pH.toFixed(2)} (5–95% range ${r.pH_lo.toFixed(2)}–${r.pH_hi.toFixed(2)}), ${signed(r.pH - rows[0].pH, 3)} since ${YEAR0}`,
      `Hydrogen ions: ${hOf(r.pH).toFixed(1)} nmol/kg, ${signed(r.acidity_change_pct, 0)}% vs pre-industrial`,
      `Aragonite Ω: ${r.omega_arag.toFixed(2)} (shells dissolve below 1)`,
      location.origin + shareUrl(),
    ].join('\n');
  }
  $('summaryBtn').addEventListener('click', () => {
    const b = $('summaryBtn'), done = (msg) => { b.textContent = msg; setTimeout(() => { b.textContent = 'Copy summary'; }, 1600); };
    if (navigator.clipboard) navigator.clipboard.writeText(summaryText()).then(() => done('Copied'), () => done('Copying is blocked'));
    else done('Copying is blocked');
  });

  /* ================= CSV EXPORT ================= */
  // Exactly the rows the charts are drawing, with the settings that produced them in a comment header.
  const CSV_COLS = ['year', 'phase', 'co2_ppm', 'pH', 'pH_lo', 'pH_hi', 'acidity_change_pct', 'omega_arag', 'omega_arag_lo', 'omega_arag_hi', 'dic_umol_kg', 'co3_umol_kg'];
  function projectionCsv() {
    const scn = state.scenario === 'custom' ? `custom (${state.co2_50} ppm in 2050, ${state.co2_100} ppm in 2100)` : PRESETS[state.scenario].label;
    const head = [
      '# Ocean pH Predictor: global-mean surface projection',
      `# scenario: ${scn}`,
      `# total alkalinity ${state.ta} umol/kg, temperature ${state.temp} C, warming ${state.warm} C/decade`,
      '# _lo/_hi = 5th-95th percentile parameter uncertainty band',
    ];
    const fmt = (v) => typeof v === 'number' ? +v.toFixed(4) : v;
    return head.concat(CSV_COLS.join(','), rows.map((r) => CSV_COLS.map((k) => fmt(r[k])).join(','))).join('\n') + '\n';
  }
  $('csvBtn').addEventListener('click', () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([projectionCsv()], { type: 'text/csv' }));
    a.href = url; a.download = `ocean-ph-${state.scenario.replace('_', '-')}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const linked = ['s', 'y', 'ta', 't', 'w', 'c50', 'c100', 'u'].some((k) => new URLSearchParams(location.search).has(k));
  const saved = linked ? null : recall();
  loadUrl(linked ? location.search : saved || '');
  if (saved) $('restoredNote').hidden = false;
  syncDials(); recompute(true);
  window.__ocean = { state, pick, setYear, getRows: () => rows, shareUrl, projectionCsv, sensitivityRuns, summaryText };
})();
