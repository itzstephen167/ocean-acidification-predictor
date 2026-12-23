// The methods page: the sensor-detection calculator and its shareable link.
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
})();
