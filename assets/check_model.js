/* Check that the browser model (assets/model.js) still reproduces the Python projections (assets/data.js).

   Run from anywhere with plain Node, no packages needed: node assets/check_model.js
   Exits with code 1 if anything is off, so it can guard a commit or a deploy.

   The uncertainty bands are not compared: Python and JavaScript draw different random numbers, so
   those differ slightly by design. Everything on the central line should match to rounding. */
'use strict';
const fs = require('fs');
const path = require('path');
const M = require('./model.js');

const read = (...p) => fs.readFileSync(path.join(__dirname, ...p), 'utf8');
const problems = [];

// data.js and common.js are browser scripts, so data.js runs against a stand-in window and the
// scenario CO₂ anchors are lifted out of common.js (the rest of that file needs a page).
const win = {};
new Function('window', read('data.js'))(win);
const D = win.OCEAN_DATA;
const found = read('..', 'common.js').match(/const PRESETS = (\{[\s\S]*?\n {2}\});/);
if (!found) throw new Error('Could not find PRESETS in common.js');
const PRESETS = new Function(`return ${found[1]};`)();

// data.js is meant to be projections.json wrapped for the browser.
if (JSON.stringify(D) !== JSON.stringify(JSON.parse(read('projections.json')))) problems.push('data.js and projections.json hold different data');

// The defaults have to agree too, or both sides could be right about different oceans.
const PARAMS = { ta: 'ta_umol_kg', temp: 'temp_c', sal: 'salinity', eq: 'equilibration', ref: 'pco2_ref_ppm', warming: 'warming_c_per_decade' };
for (const [js, py] of Object.entries(PARAMS)) {
  if (M.DEFAULTS[js] !== D.meta.params[py]) problems.push(`default ${py}: model.js has ${M.DEFAULTS[js]}, data.js has ${D.meta.params[py]}`);
}

const names = Object.keys(D.projections);
if (names.slice().sort().join() !== Object.keys(PRESETS).sort().join()) problems.push(`scenarios differ: data.js has ${names.join(', ')}; common.js has ${Object.keys(PRESETS).join(', ')}`);

// data.js is rounded to 4 decimals, which alone allows 0.00005. The rest is headroom for the
// rounded CO₂ history that the JavaScript model starts from.
const TOLERANCE = 0.0001;
const FIELDS = ['co2_ppm', 'pH', 'acidity_change_pct', 'omega_arag', 'dic_umol_kg', 'co3_umol_kg'];

for (const name of names.filter((n) => PRESETS[n])) {
  const want = D.projections[name];
  const got = M.project(want.filter((r) => r.phase === 'historical'), PRESETS[name].anchors, {}, { nMc: 0 });
  if (got.length !== want.length) problems.push(`${name}: model.js gives ${got.length} years, data.js has ${want.length}`);
  const worst = Object.fromEntries(FIELDS.map((f) => [f, { off: 0, year: null }]));
  want.forEach((w, i) => {
    const g = got[i];
    if (!g || g.year !== w.year || g.phase !== w.phase) { problems.push(`${name}: row ${i} should be ${w.year} (${w.phase})`); return; }
    for (const f of FIELDS) {
      const d = Math.abs(g[f] - w[f]), off = Number.isFinite(d) ? d : Infinity; // a missing value is always a mismatch
      if (off > worst[f].off) worst[f] = { off, year: w.year };
    }
  });
  for (const f of FIELDS) {
    if (worst[f].off > TOLERANCE) problems.push(`${name}: ${f} is off by ${worst[f].off.toPrecision(3)} in ${worst[f].year}`);
  }
  console.log(`${name.padEnd(13)} ${want.length} years, largest difference: pH ${worst.pH.off.toFixed(6)}, Ω ${worst.omega_arag.off.toFixed(6)}`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:\n` + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`\nOK: model.js reproduces data.js for ${names.length} scenarios (every value within ${TOLERANCE}).`);
