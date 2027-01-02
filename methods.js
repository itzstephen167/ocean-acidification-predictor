// The methods page: the sensor-detection calculator with its shareable link, and the chart of yearly CO₂ rises.
(function () {
  'use strict';
  const M = window.OceanModel;
  const $ = (id) => document.getElementById(id);

  // Noise in mV is turned into pH through the default electrode slope, then the Python years_to_detect_trend logic runs.
  const TREND = -0.0017;
  function detect() {
    const mv = +$('sNoise').value, n = +$('sReads').value, noisePh = mv / 1000 / M.nernstSlope();
    const yrs = M.yearsToDetectTrend(noisePh, TREND, 2, n);
    $('oNoise').textContent = mv.toFixed(1) + ' mV';
    $('detectYears').textContent = yrs ? yrs + (yrs === 1 ? ' year' : ' years') : 'Over 500 years';
    $('detectText').textContent = `of readings before the ${TREND.toString().replace('-', '−')} pH/yr trend clears two standard errors (noise ≈ ${noisePh.toFixed(4)} pH, no drift).`;
  }

  /* ================= SHAREABLE LINKS ================= */
  // ?n= is the noise in mV and ?r= the readings per year. Settings left at their defaults stay out of the link.
  const DEFAULTS = { n: '0.3', r: '1' };
  function loadUrl() {
    const q = new URLSearchParams(location.search), noise = parseFloat(q.get('n')), reads = q.get('r');
    // The slider snaps to its own range and step; readings must be one of the listed choices.
    if (Number.isFinite(noise)) $('sNoise').value = noise;
    if ([...$('sReads').options].some((o) => o.value === reads)) $('sReads').value = reads;
  }
  function shareUrl() {
    const q = new URLSearchParams();
    if ($('sNoise').value !== DEFAULTS.n) q.set('n', $('sNoise').value);
    if ($('sReads').value !== DEFAULTS.r) q.set('r', $('sReads').value);
    const qs = q.toString();
    return location.pathname + (qs ? '?' + qs : '');
  }
  let urlTimer = 0;
  function saveUrlSoon() { clearTimeout(urlTimer); urlTimer = setTimeout(() => history.replaceState(null, '', shareUrl() + location.hash), 300); }
  $('detectShare').addEventListener('click', () => {
    const b = $('detectShare'), done = (msg) => { b.textContent = msg; setTimeout(() => { b.textContent = 'Copy link'; }, 1600); };
    history.replaceState(null, '', shareUrl() + location.hash);
    if (navigator.clipboard) navigator.clipboard.writeText(location.origin + shareUrl()).then(() => done('Copied'), () => done('Use address bar'));
    else done('Use address bar');
  });

  $('sNoise').addEventListener('input', () => { detect(); saveUrlSoon(); });
  $('sReads').addEventListener('change', () => { detect(); saveUrlSoon(); });
  loadUrl(); detect();

  /* ================= YEARLY CO₂ RISE ================= */
  // The historical CO₂ in data.js from 1959 on is NOAA's Mauna Loa file, value for value; earlier years are ice-core estimates.
  const record = window.OCEAN_DATA.projections.low.filter((r) => r.phase === 'historical' && r.year >= 1959);
  const rises = record.slice(1).map((r, i) => ({ year: r.year, co2: r.co2_ppm, rise: r.co2_ppm - record[i].co2_ppm }));
  const FIRST = rises[0].year, LAST = rises[rises.length - 1].year;
  const decades = [];
  for (let d = FIRST; d <= LAST; d += 10) {
    const rs = rises.filter((r) => r.year >= d && r.year < d + 10);
    decades.push({ from: d, to: rs[rs.length - 1].year, mean: rs.reduce((t, r) => t + r.rise, 0) / rs.length });
  }
  const top = rises.reduce((a, b) => (b.rise > a.rise ? b : a));
  let riseYear = LAST;

  const PAD = { l: 46, r: 20, t: 14, b: 26 }, MAX = Math.ceil(top.rise);
  const canvas = $('riseChart'), ctx = canvas.getContext('2d');
  let cw = 0, ch = 0;
  function size() { const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2); cw = r.width; ch = r.height; canvas.width = cw * d; canvas.height = ch * d; ctx.setTransform(d, 0, 0, d, 0, 0); drawRise(); }

  function drawRise() {
    if (!cw) return;
    // Chart colours come from CSS custom properties so the canvas follows dark mode.
    const cs = getComputedStyle(document.documentElement), ink = (k) => cs.getPropertyValue('--chart-' + k).trim();
    const step = (cw - PAD.l - PAD.r) / rises.length, ph = ch - PAD.t - PAD.b;
    const X = (y) => PAD.l + (y - FIRST) * step, Y = (v) => PAD.t + (1 - v / MAX) * ph;
    ctx.clearRect(0, 0, cw, ch);
    ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    ctx.strokeStyle = ink('grid'); ctx.fillStyle = ink('text'); ctx.lineWidth = 1;
    for (let v = 0; v <= MAX; v++) { ctx.beginPath(); ctx.moveTo(PAD.l, Y(v)); ctx.lineTo(cw - PAD.r, Y(v)); ctx.stroke(); ctx.fillText(v, PAD.l - 8, Y(v)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const d of decades) ctx.fillText(d.from, X(d.from) + step / 2, ch - PAD.b + 8);
    // bars, with the chosen year at full strength
    const gap = Math.min(2, step * 0.25);
    ctx.fillStyle = '#6a4cf5';
    for (const r of rises) { ctx.globalAlpha = r.year === riseYear ? 1 : 0.45; ctx.fillRect(X(r.year) + gap / 2, Y(r.rise), step - gap, Y(0) - Y(r.rise)); }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#f2734f'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
    for (const d of decades) { ctx.beginPath(); ctx.moveTo(X(d.from), Y(d.mean)); ctx.lineTo(X(d.to + 1), Y(d.mean)); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  function showRise() {
    const r = rises[riseYear - FIRST];
    $('riseOut').innerHTML = `<b>${r.year}:</b> up ${r.rise.toFixed(2)} ppm to ${r.co2.toFixed(2)} ppm.`;
    drawRise();
  }
  const pickRise = (e) => {
    const b = canvas.getBoundingClientRect(), i = Math.floor((e.clientX - b.left - PAD.l) / (b.width - PAD.l - PAD.r) * rises.length);
    const year = FIRST + Math.min(rises.length - 1, Math.max(0, i));
    if (year !== riseYear) { riseYear = year; showRise(); }
  };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pickRise(e); canvas.onpointermove = pickRise; });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { canvas.onpointermove = null; });

  const early = decades[0], late = decades[decades.length - 1];
  $('riseNote').textContent = `Click or drag on the chart to choose a year. CO₂ rose by ${early.mean.toFixed(2)} ppm a year on average in ${early.from}–${early.to}, and by ${late.mean.toFixed(2)} ppm a year in ${late.from}–${late.to}. The largest rise was ${top.rise.toFixed(2)} ppm in ${top.year}.`;
  $('riseBody').innerHTML = record.map((r, i) => `<tr><td>${r.year}</td><td>${r.co2_ppm.toFixed(2)}</td><td>${i ? rises[i - 1].rise.toFixed(2) : '–'}</td></tr>`).join('');

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawRise);
  window.addEventListener('themechange', drawRise);
  // Printing switches to the light palette, so the chart is redrawn for paper and again afterwards.
  window.matchMedia('print').addEventListener('change', drawRise);
  showRise();
  new ResizeObserver(size).observe(canvas);
})();
