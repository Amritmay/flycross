// Visible phenotype of an individual: what you would score under the microscope.
import { hinfo } from './elements.js';
import { DOMINANT, RECESSIVE, W_PARTIAL } from './knowledge.js';

const EYE_EXTRA = ['pr', 'ry', 'ca', 'g', 'car', 'lt', 'kar', 'pn', 'se', 'lz', 'ec', 'ro', 'ey'];
const EYE_HANDLED = new Set(['w', 'v', 'cn', 'st', 'bw', ...EYE_EXTRA]);

function uniq(a) { return [...new Set(a)]; }

export function phenotype(ind) {
  const sexH = ind.X.map(hinfo);
  const xH = sexH.filter((h) => h.xDose > 0);
  const autoH = ['2', '3', '4'].flatMap((c) => ind[c].map(hinfo));
  const allH = [...sexH, ...autoH];
  const homsFor = (chr) => (chr === 'X' ? xH : ind[chr].map(hinfo));
  const chips = [];

  const rescue = new Set(), full = new Set();
  for (const h of allH) { h.rescue.forEach((g) => rescue.add(g)); h.fullRescue.forEach((g) => full.add(g)); }
  const mutantAll = (id) => {
    const hs = homsFor(RECESSIVE[id].chr);
    return hs.length > 0 && hs.every((h) => h.rec.has(id));
  };
  const expressed = (id) => mutantAll(id) && !rescue.has(id) && !full.has(id);

  // Dominant markers
  const dom = new Set();
  allH.forEach((h) => h.dom.forEach((d) => dom.add(d)));
  for (const d of dom) chips.push({ kind: 'dom', label: DOMINANT[d].label, title: DOMINANT[d].desc });

  // Eye colour
  const mw = allH.reduce((s, h) => s + h.mw, 0);
  if (!full.has('w') && mutantAll('w')) {
    const alleles = xH.flatMap((h) => h.rec.get('w') || []);
    const partial = alleles.map((a) => W_PARTIAL[a]).find(Boolean);
    let label;
    if (mw === 0) label = partial ? `${partial} eyes` : 'white eyes';
    else if (mw === 1) label = 'light orange eyes (1× mini-white)';
    else if (mw === 2) label = 'orange–red eyes (2× mini-white)';
    else label = `red eyes (${mw}× mini-white)`;
    chips.push({ kind: 'eye', label, title: mw ? 'mini-white (w[+mC]/w[+mW.hs]) is dose dependent and position dependent' : 'w mutant' });
  } else {
    const brown = ['v', 'cn', 'st'].filter(expressed);
    const bw = expressed('bw');
    if (brown.length && bw) chips.push({ kind: 'eye', label: `white eyes (bw + ${brown.join('/')})` });
    else if (brown.length) chips.push({ kind: 'eye', label: `bright red eyes (${brown.join('/')})` });
    else if (bw) chips.push({ kind: 'eye', label: 'brown eyes' });
    for (const id of EYE_EXTRA) if (expressed(id)) chips.push({ kind: 'eye', label: RECESSIVE[id].desc });
  }

  // Other recessives (body, bristles, wings)
  for (const id of Object.keys(RECESSIVE)) {
    if (EYE_HANDLED.has(id)) continue;
    if (expressed(id)) chips.push({ kind: 'rec', label: RECESSIVE[id].desc, title: `${id} homozygous/hemizygous` });
  }

  // User-defined genes of interest
  const seen = new Set();
  for (const h of allH) {
    for (const c of h.custom) {
      const lib = c.lib;
      if (seen.has(lib.symbol)) continue;
      seen.add(lib.symbol);
      if (lib.inheritance === 'dominant') {
        chips.push({ kind: 'custom', raw: lib.symbol, label: lib.phenotype || lib.symbol });
      } else if (lib.inheritance === 'recessive') {
        const hs = homsFor(lib.chr || '2');
        if (hs.length && hs.every((x) => x.custom.some((y) => y.lib.symbol === lib.symbol))) {
          chips.push({ kind: 'custom', raw: lib.symbol, label: lib.phenotype || `${lib.symbol} homozygous` });
        }
      }
    }
  }

  // Fluorescence
  for (const f of uniq(allH.flatMap((h) => h.fluor))) chips.push({ kind: 'fluor', label: f });

  // Binary expression systems
  const R = allH.flatMap((h) => h.roles);
  const byRole = (r) => R.filter((x) => x.role === r);
  const dbd = byRole('GAL4-DBD'), ad = byRole('GAL4-AD');
  const gal4 = [...byRole('GAL4')];
  if (dbd.length && ad.length) gal4.push({ role: 'GAL4', name: `split-GAL4 (${ad[0].name} ∩ ${dbd[0].name})`, onBal: false });
  const systems = [
    ['GAL4', gal4, byRole('UAS')],
    ['LexA', byRole('LexA'), byRole('LexAop')],
    ['QF', byRole('QF'), byRole('QUAS')],
  ];
  for (const [sys, ds, rs] of systems) {
    const pairs = [];
    for (const d of ds) for (const r of rs) if (!(d.onBal && r.onBal)) pairs.push([d, r]);
    if (!pairs.length) continue;
    let label = `${uniq(pairs.map((p) => p[0].name)).join(' + ')} > ${uniq(pairs.map((p) => p[1].name)).join(' + ')}`;
    let title = `${sys} drives expression of the responder`;
    if (sys === 'GAL4') {
      const g80 = [...byRole('GAL80'), ...byRole('GAL80ts')];
      if (g80.length) {
        const ts = g80.some((x) => x.role === 'GAL80ts');
        label += ts ? ' (GAL80ts: off at 18 °C, on at 29 °C)' : ' (repressed by GAL80)';
        title += '; GAL80 present';
      }
    }
    chips.push({ kind: 'expr', label, title });
  }

  const key = chips.map((c) => c.label).sort().join('|');
  return { chips, key };
}
