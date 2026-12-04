// Bulk validation over the whole BDSC snapshot: parse every stock, compare the parser's own
// chromosome guesses with BDSC's "Ch # all", and run sample crosses. Open tests/bdsc.html.
import { parseStock, parseParent } from '../js/parser.js';
import { chOverrides, fromRecord, loadGeneMap } from '../js/bdsc.js';
import { cross } from '../js/engine.js';
import { setContext } from '../js/elements.js';

const useGenes = !new URLSearchParams(location.search).has('nogenes');
if (useGenes) await loadGeneMap();
setContext([], {});
document.getElementById('out').insertAdjacentHTML('beforebegin', `<p>Gene → chromosome table: <b>${useGenes ? 'on' : 'off'}</b> (add <code>?nogenes</code> to compare)</p>`);
const out = document.getElementById('out');
const log = (h) => { out.insertAdjacentHTML('beforeend', h); };

const meta = await fetch('../data/bdsc/meta.json').then((r) => r.json());
const all = [];
for (const k of meta.shards) {
  const d = await fetch(`../data/bdsc/s${k}.json`).then((r) => r.json());
  for (const [n, [gt, ch]] of Object.entries(d)) all.push([+n, gt, ch]);
}
log(`<p>Loaded ${all.length} stocks (snapshot ${meta.snapshot}).</p>`);

const stats = { total: 0, wt: 0, withCh: 0, chMapped: 0, autoAgrees: 0, parseErr: 0, femaleOk: 0, maleOk: 0, crashes: 0 };
const disagree = [], unmapped = [], errs = [], noMale = [];
const t0 = performance.now();
for (const [n, gt, ch] of all) {
  stats.total++;
  try {
    if (ch === 'wt') { stats.wt++; continue; }
    stats.withCh++;
    const ov = chOverrides(gt, ch);
    const auto = parseStock(gt, []);
    if (auto.errors.length) { stats.parseErr++; if (errs.length < 15) errs.push([n, gt, auto.errors[0]]); continue; }
    if (ov.length) {
      stats.chMapped++;
      const autoSlots = auto.fields.map((f) => f.slot);
      if (autoSlots.join() === ov.join()) stats.autoAgrees++;
      else if (disagree.length < 25) disagree.push([n, gt, ch, autoSlots.join(','), ov.join(',')]);
    } else if (unmapped.length < 15) unmapped.push([n, gt, ch]);
    const rec = fromRecord(n, gt, ch);
    if (parseParent(rec.text, { sex: 'F', overrides: rec.overrides }).ind) stats.femaleOk++;
    if (parseParent(rec.text, { sex: 'M', overrides: rec.overrides }).ind) stats.maleOk++;
    else if (noMale.length < 10) noMale.push([n, gt]);
  } catch (e) {
    stats.crashes++;
    if (errs.length < 15) errs.push([n, gt, 'CRASH ' + e.message]);
  }
}
// Sample self-crosses (every 40th stock) to make sure the engine never throws.
let crossed = 0, crossCrash = 0;
for (let i = 0; i < all.length; i += 40) {
  const [n, gt, ch] = all[i];
  const rec = fromRecord(n, gt, ch);
  const f = parseParent(rec.text, { sex: 'F', overrides: rec.overrides });
  const m = parseParent(rec.text, { sex: 'M', overrides: rec.overrides });
  if (!f.ind || !m.ind) continue;
  try { cross(f.ind, m.ind); crossed++; } catch (e) { crossCrash++; if (errs.length < 20) errs.push([n, gt, 'CROSS CRASH ' + e.message]); }
}
const ms = Math.round(performance.now() - t0);
const pc = (a, b) => `${((100 * a) / b).toFixed(2)}%`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const table = (rows) => `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
log(`<h2>Summary (${ms} ms)</h2><ul>
<li>Strain-name (wt) stocks: ${stats.wt}</li>
<li>Parse errors: ${stats.parseErr} (${pc(stats.parseErr, stats.withCh)}) · crashes: ${stats.crashes}</li>
<li>"Ch # all" mapped onto fields: ${stats.chMapped} (${pc(stats.chMapped, stats.withCh)})</li>
<li>Parser's own guess agrees with BDSC chromosomes: ${stats.autoAgrees}/${stats.chMapped} (${pc(stats.autoAgrees, stats.chMapped)})</li>
<li>Usable as female: ${pc(stats.femaleOk, stats.withCh)} · as male: ${pc(stats.maleOk, stats.withCh)}</li>
<li>Sample self-crosses run: ${crossed}, crashes: ${crossCrash}</li></ul>
<h3>Auto-guess disagreements (stock, genotype, Ch, auto, BDSC)</h3>${table(disagree)}
<h3>Ch not mappable (falls back to auto)</h3>${table(unmapped)}
<h3>Errors</h3>${table(errs)}
<h3>No male possible</h3>${table(noMale)}`);
window.__bdsc = { stats, crossed, crossCrash, disagree, unmapped, errs, noMale };
