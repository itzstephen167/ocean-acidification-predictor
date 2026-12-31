// The marine life page: compare the model's aragonite Ω with the levels shell-builders are known to struggle below.
(function () {
  'use strict';
  const D = window.OCEAN_DATA, M = window.OceanModel, { PRESETS, YEAR0, YEAR1 } = window.OceanSite;
  const $ = (id) => document.getElementById(id);
  const SCALE = 5; // the Ω bar runs from 0 to 5
  const listOf = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];

  // Same values as the explorer's region presets, so "Open in the explorer" shows the same Ω.
  const REGIONS = {
    open: { label: 'open ocean', ta: 2300, temp: 18, note: 'The model default: a mid-latitude open-ocean surface.' },
    polar: { label: 'polar', ta: 2280, temp: 1, note: 'Cold water holds more CO₂, so polar seas start lower and reach corrosive levels first.' },
    tropical: { label: 'tropical', ta: 2350, temp: 28, note: 'Warm, high-alkalinity water: the best-buffered surface, and home to most coral reefs.' },
  };

  // Rounded thresholds from the literature, highest first. These are the only hand-entered numbers on the page.
  const GROUPS = [
    { omega: 3, name: 'Warm-water coral reefs', tag: 'Reefs',
      text: 'Healthy reefs today are mostly found where Ω is above about 3. Below it, corals build skeleton more slowly and erosion can start to outpace reef growth.',
      cite: 'Kleypas et al. 1999; Hoegh-Guldberg et al. 2007' },
    { omega: 1.5, name: 'Sea butterflies and shellfish larvae', tag: 'Plankton',
      text: 'Pteropods (sea butterflies) show shell dissolution, and oyster and mussel larvae struggle to build their first shell, once Ω drops below about 1.5.',
      cite: 'Bednaršek et al. 2019; Waldbusser et al. 2015' },
    { omega: 1, name: 'Any unprotected aragonite shell', tag: 'Chemistry',
      text: 'Below 1 the water is corrosive to aragonite itself: bare shell and skeleton dissolve unless the animal spends energy to protect it.',
      cite: 'The definition of Ω (see the glossary)' },
  ];

  const hist = D.projections.low.filter((r) => r.phase === 'historical');
  const q = new URLSearchParams(location.search);
  const qy = parseInt(q.get('y'), 10);
  const state = {
    scenario: PRESETS[q.get('s')] ? q.get('s') : 'intermediate',
    region: REGIONS[q.get('r')] ? q.get('r') : 'open',
    year: qy >= YEAR0 && qy <= YEAR1 ? qy : 2025,
  };

  /* ---------- series ---------- */
  // The open ocean uses the published projections; other regions rerun the same model with their preset (central values only).
  const cache = new Map();
  function rows() {
    if (state.region === 'open') return D.projections[state.scenario];
    const key = state.scenario + '|' + state.region;
    if (!cache.has(key)) {
      const r = REGIONS[state.region];
      cache.set(key, M.project(hist, PRESETS[state.scenario].anchors, { ta: r.ta, temp: r.temp }, { nMc: 0 }));
    }
    return cache.get(key);
  }
  // The first year Ω is below the threshold (the paths only fall or level off, so it rarely climbs back).
  function firstBelow(series, omega) {
    const r = series.find((x) => x.omega_arag < omega);
    return r ? r.year : null;
  }

  /* ---------- chart ---------- */
  const PAD = { l: 46, r: 20, t: 14, b: 26 };
  const canvas = $('lifeChart'), ctx = canvas.getContext('2d');
  let cw = 0, ch = 0;
  function size() { const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cw = r.width; ch = r.height; canvas.width = cw * d; canvas.height = ch * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw(); }

  // Chart colours come from CSS custom properties so the canvas follows dark mode.
  let C = {};
  const readColors = () => { const cs = getComputedStyle(document.documentElement); for (const k of ['grid', 'text', 'split', 'split-text', 'cursor', 'dot']) C[k] = cs.getPropertyValue('--chart-' + k).trim(); };

  function draw() {
    if (!cw) return;
    const series = rows(), pw = cw - PAD.l - PAD.r, ph = ch - PAD.t - PAD.b;
    // The axis is the same 0 to 5 as the bar above, so regions can be compared by eye.
    const X = (y) => PAD.l + (y - YEAR0) / (YEAR1 - YEAR0) * pw, Y = (v) => PAD.t + (1 - v / SCALE) * ph;
    ctx.clearRect(0, 0, cw, ch);
    ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    // grid
    ctx.strokeStyle = C.grid; ctx.fillStyle = C.text; ctx.lineWidth = 1; ctx.textAlign = 'right';
    for (let v = 0; v <= SCALE; v++) { ctx.beginPath(); ctx.moveTo(PAD.l, Y(v)); ctx.lineTo(cw - PAD.r, Y(v)); ctx.stroke(); ctx.fillText(v.toFixed(1), PAD.l - 8, Y(v)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let y = YEAR0; y <= YEAR1; y += 50) ctx.fillText(y, X(y), ch - PAD.b + 8);
    // projection start
    const fx = X(M.LAST_OBS_YEAR); ctx.strokeStyle = C.split; ctx.beginPath(); ctx.moveTo(fx, PAD.t); ctx.lineTo(fx, ch - PAD.b); ctx.stroke();
    ctx.fillStyle = C['split-text']; ctx.textAlign = 'right'; ctx.fillText('observed', fx - 6, PAD.t + 2); ctx.textAlign = 'left'; ctx.fillText('projected', fx + 6, PAD.t + 2);
    // thresholds, named by the badge on each card below
    ctx.textBaseline = 'bottom';
    for (const g of GROUPS) {
      ctx.strokeStyle = '#e5484d'; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(PAD.l, Y(g.omega)); ctx.lineTo(cw - PAD.r, Y(g.omega)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.text; ctx.fillText(`${g.tag}: Ω ${g.omega}`, PAD.l + 6, Y(g.omega) - 3);
    }
    // the path, its year marker, and a ring at each crossing
    ctx.strokeStyle = '#6a4cf5'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); series.forEach((r, i) => { const x = X(r.year), y = Y(r.omega_arag); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    const mx = X(state.year);
    ctx.strokeStyle = C.cursor; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, PAD.t); ctx.lineTo(mx, ch - PAD.b); ctx.stroke();
    const dot = (year, r, ink) => { ctx.fillStyle = C.dot; ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(year), Y(series[year - YEAR0].omega_arag), r, 0, 6.283); ctx.fill(); ctx.stroke(); };
    for (const g of GROUPS) { const cross = firstBelow(series, g.omega); if (cross !== null && cross !== YEAR0) dot(cross, 4, '#e5484d'); }
    dot(state.year, 5.5, '#6a4cf5');
  }

  function dataTable() {
    $('lifeCaption').textContent = `${$('lifeChartTitle').textContent}, every 10 years. The selected year (${state.year}) is highlighted.`;
    $('lifeBody').innerHTML = rows().filter((r) => r.year % 10 === 0 || r.year === state.year).map((r) =>
      `<tr${r.year === state.year ? ' class="now" aria-current="true"' : ''}><td>${r.year}</td><td>${r.omega_arag.toFixed(2)}</td><td>${GROUPS.filter((g) => r.omega_arag < g.omega).map((g) => g.tag).join(', ') || 'None'}</td></tr>`).join('');
  }
  $('lifeTableBox').addEventListener('toggle', () => { if ($('lifeTableBox').open) dataTable(); });

  /* ---------- render ---------- */
  function render() {
    const series = rows(), now = series[state.year - YEAR0].omega_arag;
    $('lifeYearLabel').textContent = state.year;
    $('lifeYearOut').textContent = state.year;
    $('lifeYear').value = state.year;
    $('lifeRegionNote').textContent = REGIONS[state.region].note + ` Ω here is ${now.toFixed(2)}.`;
    $('lifeFill').style.width = Math.min(now / SCALE, 1) * 100 + '%';

    const title = `Aragonite saturation (Ω): ${REGIONS[state.region].label}, ${PRESETS[state.scenario].label.toLowerCase().replace(' emissions', '')} emissions`;
    if ($('lifeChartTitle').textContent !== title) $('lifeChartTitle').textContent = title;
    if ($('lifeTableBox').open) dataTable();
    draw();

    const below = GROUPS.filter((g) => now < g.omega);
    $('lifeSummary').textContent = below.length
      ? `In ${state.year}, Ω ${now.toFixed(2)} is below the line for ${listOf(below.map((g) => g.name.toLowerCase()))}.`
      : `In ${state.year}, Ω ${now.toFixed(2)} is above every threshold on this page.`;

    $('lifeCards').innerHTML = GROUPS.map((g) => {
      const ok = now >= g.omega, cross = firstBelow(series, g.omega);
      const when = cross === null ? `Not crossed by ${YEAR1} on this path.`
        : cross === YEAR0 ? `Already below in ${YEAR0}, before industrial CO₂.`
        : `First drops below in ${cross}${cross > M.LAST_OBS_YEAR ? ' (projected)' : ''}.`;
      const link = `explore.html?s=${state.scenario}&y=${cross || state.year}` +
        (state.region === 'open' ? '' : `&ta=${REGIONS[state.region].ta}&t=${REGIONS[state.region].temp}`);
      return `<div class="card life-card"><div class="card-head"><h2>${g.name}</h2>` +
        `<span class="badge${ok ? ' teal' : ''}">${ok ? 'Above' : 'Below'} Ω ${g.omega}</span></div>` +
        `<p class="card-sub">${g.text}</p>` +
        `<p class="life-when">${when}</p>` +
        `<p class="note">Source: ${g.cite}. <a class="term" href="${link}">Open ${cross || state.year} in the explorer</a></p></div>`;
    }).join('');

    const p = new URLSearchParams();
    if (state.scenario !== 'intermediate') p.set('s', state.scenario);
    if (state.region !== 'open') p.set('r', state.region);
    if (state.year !== 2025) p.set('y', state.year);
    history.replaceState(null, '', p.toString() ? '?' + p : location.pathname);
  }

  $('lifeTicks').innerHTML = GROUPS.map((g) =>
    `<i class="life-tick" style="left:${g.omega / SCALE * 100}%"><span>Ω ${g.omega}</span></i>`).join('');

  /* ---------- controls ---------- */
  function seg(id, attr, key) {
    const btns = document.querySelectorAll(`#${id} button`);
    const sync = () => btns.forEach((b) => { const on = b.dataset[attr] === state[key]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    btns.forEach((b) => b.addEventListener('click', () => { state[key] = b.dataset[attr]; sync(); render(); }));
    sync();
  }
  seg('lifeSeg', 's', 'scenario');
  seg('lifeRegion', 'r', 'region');
  $('lifeYear').addEventListener('input', (e) => { state.year = +e.target.value; render(); });
  const scrub = (e) => { const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r); state.year = Math.round(YEAR0 + Math.min(1, Math.max(0, x)) * (YEAR1 - YEAR0)); render(); };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); scrub(e); canvas.onpointermove = scrub; });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { canvas.onpointermove = null; });

  readColors();
  const recolor = () => { readColors(); draw(); };
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  window.addEventListener('themechange', recolor);
  // Printing switches to the light palette, so the chart is redrawn for paper and again afterwards.
  window.matchMedia('print').addEventListener('change', recolor);
  render();
  new ResizeObserver(size).observe(canvas);
  window.__life = { render, rows, state: () => ({ ...state }) };
})();
