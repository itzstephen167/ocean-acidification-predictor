// The timeline page: scroll through milestone years; the sticky readout shows the model's state for the one in view.
(function () {
  'use strict';
  const D = window.OCEAN_DATA, { PRESETS, YEAR0, YEAR1 } = window.OceanSite;
  const $ = (id) => document.getElementById(id);
  const signed = (v, dec) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(dec);

  const YEARS = [1850, 1900, 1950, 1975, 2000, 2025, 2050, 2075, 2100];
  const LAST_OBS = 2025;
  // ?s=scenario&y=year. A year between milestones opens at the nearest one.
  const q = new URLSearchParams(location.search), linkYear = parseInt(q.get('y'), 10);
  const nearest = (y) => YEARS.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
  const state = { scenario: PRESETS[q.get('s')] ? q.get('s') : 'intermediate', year: Number.isFinite(linkYear) ? nearest(linkYear) : YEARS[0] };
  const rowAt = (y) => D.projections[state.scenario][y - YEAR0];

  // pH change over the ten years up to a milestone (1850 has no earlier data, so it uses 1850–1860).
  function decadeRate(y) {
    const from = Math.max(YEAR0, y - 10), to = from + 10;
    return { from, to, d: rowAt(to).pH - rowAt(from).pH };
  }
  function rateText(y) {
    const { from, to, d } = decadeRate(y);
    const how = Math.abs(d) < 0.0005 ? 'pH is holding almost steady' : `pH is ${d < 0 ? 'falling' : 'rising'} by ${Math.abs(d).toFixed(3)}`;
    return `${how} per decade (${from}–${to}).`;
  }

  /* ================= MILESTONE CARDS ================= */
  // Every sentence is built from the model's numbers, so nothing here is hand-written data.
  function blurb(y) {
    const r = rowAt(y), first = rowAt(YEAR0);
    if (y === YEAR0) return `The model's starting point: ${Math.round(r.co2_ppm)} ppm of CO₂, surface pH ${r.pH.toFixed(2)} and aragonite Ω ${r.omega_arag.toFixed(2)}.`;
    const prev = rowAt(YEARS[YEARS.indexOf(y) - 1]);
    return `CO₂ ${signed(r.co2_ppm - prev.co2_ppm, 0)} ppm and pH ${signed(r.pH - prev.pH, 3)} since ${YEARS[YEARS.indexOf(y) - 1]}. ` +
      `Since 1850, pH has moved ${signed(r.pH - first.pH, 2)} and Ω ${signed(r.omega_arag - first.omega_arag, 2)}.`;
  }
  function renderList() {
    $('tlList').innerHTML = YEARS.map((y) => {
      const proj = y > LAST_OBS;
      return `<li class="card tl-item" data-y="${y}"><div class="card-head"><h2>${y}</h2>` +
        `<span class="badge${proj ? ' purple' : ' teal'}">${proj ? 'Projected' : 'Observed CO₂'}</span></div>` +
        `<p class="card-sub">${blurb(y)}</p>` +
        `<p class="card-sub tl-rate">The pace here: ${rateText(y)}</p>` +
        `<a class="btn soft small" href="explore.html?s=${state.scenario}&y=${y}">Open ${y} in the explorer</a></li>`;
    }).join('');
    items = [...$('tlList').children];
    items.forEach((li) => spy.observe(li));
    show(state.year);
  }

  /* ================= READOUT ================= */
  function show(y) {
    state.year = y;
    const r = rowAt(y), first = rowAt(YEAR0);
    $('tlYear').textContent = y;
    $('tlPhase').textContent = y > LAST_OBS ? 'Projected' : 'Observed CO₂';
    $('tlPhase').className = 'badge ' + (y > LAST_OBS ? 'purple' : 'teal');
    $('tlFill').style.width = ((y - YEAR0) / (YEAR1 - YEAR0) * 100) + '%';
    $('tlCo2').textContent = Math.round(r.co2_ppm);
    $('tlPh').textContent = r.pH.toFixed(2);
    $('tlPhDelta').textContent = `${signed(r.pH - first.pH, 2)} since 1850`;
    $('tlOmega').textContent = r.omega_arag.toFixed(2);
    $('tlAcid').textContent = '+' + r.acidity_change_pct.toFixed(0) + '%';
    $('tlRate').textContent = `Pace in ${y}: ${rateText(y)}`;
    items.forEach((li) => li.classList.toggle('now', +li.dataset.y === y));
  }

  // The milestone crossing the middle of the screen drives the readout; focusing or clicking a card does too.
  let items = [];
  const spy = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { show(+e.target.dataset.y); saveUrlSoon(); } }), { rootMargin: '-45% 0px -50% 0px' });
  $('tlList').addEventListener('focusin', (e) => { const li = e.target.closest('.tl-item'); if (li) { show(+li.dataset.y); saveUrlSoon(); } });
  $('tlList').addEventListener('click', (e) => { const li = e.target.closest('.tl-item'); if (li) { show(+li.dataset.y); saveUrlSoon(); } });

  /* ================= SHAREABLE LINKS ================= */
  // Defaults (intermediate, 1850) are left out.
  function shareUrl() {
    const p = new URLSearchParams();
    if (state.scenario !== 'intermediate') p.set('s', state.scenario);
    if (state.year !== YEARS[0]) p.set('y', state.year);
    const qs = p.toString();
    return location.pathname + (qs ? '?' + qs : '');
  }
  // Waits for the scrolling to settle, so passing several milestones changes the address once.
  let urlTimer = 0;
  function saveUrlSoon() { clearTimeout(urlTimer); urlTimer = setTimeout(() => history.replaceState(null, '', shareUrl()), 300); }
  $('tlShare').addEventListener('click', () => {
    const b = $('tlShare'), done = (msg) => { b.textContent = msg; setTimeout(() => { b.textContent = 'Copy link'; }, 1600); };
    clearTimeout(urlTimer);
    history.replaceState(null, '', shareUrl());
    if (navigator.clipboard) navigator.clipboard.writeText(location.origin + shareUrl()).then(() => done('Copied'), () => done('Use address bar'));
    else done('Use address bar');
  });

  /* ================= SCENARIO ================= */
  function pick(s) {
    state.scenario = s;
    document.querySelectorAll('#tlSeg button').forEach((b) => { const on = b.dataset.s === s; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    $('tlScn').textContent = `After 2025: ${D.meta.scenarios[s]}.`;
    renderList();
    saveUrlSoon();
  }
  document.querySelectorAll('#tlSeg button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.s)));

  pick(state.scenario);
  // A linked year opens with its card mid-screen, which is also where the scroll watcher looks.
  if (state.year !== YEARS[0]) items[YEARS.indexOf(state.year)].scrollIntoView({ block: 'center', behavior: 'instant' });
  window.__timeline = { show, pick, decadeRate, shareUrl, state: () => ({ ...state }) };
})();
