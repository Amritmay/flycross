// In-browser tests: open tests/index.html through a local server.
import { parseParent, parseStock, serializeInd, indKey } from '../js/parser.js';
import { cross } from '../js/engine.js';
import { setContext } from '../js/elements.js';
import { phenotype } from '../js/phenotype.js';
import { EXAMPLES } from '../js/knowledge.js';
import { chOverrides, fromRecord } from '../js/bdsc.js';
import { numberNew, nextNo, relocate, ensureNumbers, treeOwner, linkOf, compareNo } from '../js/numbering.js';

const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); }
}
function eq(a, b, msg = '') {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} expected ${B}, got ${A}`);
}
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }

const slots = (text) => parseStock(text).fields.map((f) => f.slot);
const ind = (text, sex) => {
  const r = parseParent(text, { sex });
  if (!r.ind) throw new Error(`parse failed for "${text}": ${r.errors.join('; ')}`);
  return r.ind;
};
const viable = (res) => res.classes.filter((c) => c.status !== 'lethal');
const has = (c, label) => c.pheno.chips.some((x) => x.label.includes(label));

setContext([
  { symbol: 'myGene[KO]', chr: '2', inheritance: 'recessive', lethal: true, phenotype: '' },
  { symbol: 'UAS-myGene', chr: '3', inheritance: 'none', role: 'UAS' },
], {});

// ---------- Parser: chromosome assignment on real BDSC strings ----------
test('36303: y v; attP2 → X, 3', () => eq(slots('y[1] v[1]; P{y[+t7.7]=CaryP}attP2'), ['X', '3']));
test('7019: GAL80ts; TM2/TM6B → X, 2, 3', () => eq(slots('w[*]; P{w[+mC]=tubP-GAL80[ts]}20; TM2/TM6B, Tb[1]'), ['X', '2', '3']));
test('6663 → X, 3', () => eq(slots('w[1118]; Dr[Mio]/TM3, P{w[+mC]=GAL4-twi.G}2.3, P{UAS-2xEGFP}AH2.3, Sb[1] Ser[1]'), ['X', '3']));
test('3703 → X, 2, 3', () => eq(slots('w[1118]/Dp(1;Y)y[+]; CyO/nub[1] Adc[b-1] sna[Sco] lt[1] stw[3]; MKRS/TM6B, Tb[1]'), ['X', '2', '3']));
test('25709 Msp300[attP40] → X, 2', () => eq(slots('y[1] v[1] P{y[+t7.7]=nanos-phiC31\\int.NLS}X; P{y[+t7.7]=CaryP}Msp300[attP40]'), ['X', '2']));
test('4414 → X, 2', () => eq(slots('y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]'), ['X', '2']));
test('2506 T(2;3) → X, 2', () => eq(slots('y[1] w[*]; T(2;3)CyO-TM6B, Tb[1]/betaTub60D[Pin-88K]'), ['X', '2']));
test('four fields are positional', () => eq(slots('w; +; +; ey[D]'), ['X', '2', '3', '4']));
test('ambiguous field flagged uncertain', () => {
  const f = parseStock('w[1118]; P{UAS-foo}2').fields;
  ok(f[1].uncertain, 'second field should be uncertain');
});
test('custom gene votes its chromosome', () => eq(slots('w[1118]; myGene[KO]/CyO; UAS-myGene'), ['X', '2', '3']));
test('all EXAMPLES parse without errors', () => {
  for (const ex of EXAMPLES) {
    const st = parseStock(ex.text);
    ok(!st.errors.length, `${ex.stock}: ${st.errors.join(';')}`);
  }
});
test('elements and separators preserved', () => {
  const r = parseStock('w[1118]; Dr[Mio]/TM3, P{w[+mC]=GAL4-twi.G}2.3, P{UAS-2xEGFP}AH2.3, Sb[1] Ser[1]');
  const bal = r.auto['3'][1];
  eq(bal.els.map((e) => e.raw), ['TM3', 'P{w[+mC]=GAL4-twi.G}2.3', 'P{UAS-2xEGFP}AH2.3', 'Sb[1]', 'Ser[1]']);
  eq(bal.els[1].sep, ', ');
});

// ---------- Sex chromosomes ----------
test('male from X-balanced stock offers both Xs, viable first', () => {
  const r = parseParent('Df(1)ED7413, w[1118]/FM7j, Bar[1]', { sex: 'M' });
  eq(r.sexOpts.length, 2);
  ok(r.sexOpts[0].label.startsWith('FM7j'), 'FM7j/Y should be default (Df hemizygous lethal)');
});
test('3703 male is w/Dp(1;Y)y+', () => {
  const r = parseParent('w[1118]/Dp(1;Y)y[+]; CyO/Sco', { sex: 'M' });
  eq(r.sexOpts[0].label, 'w[1118] / Dp(1;Y)y[+]');
});

// ---------- Crosses ----------
test('CyO/+ × CyO/+ → 2 Curly : 1 straight (CyO/CyO dies)', () => {
  const res = cross(ind('CyO/+', 'F'), ind('CyO/+', 'M'));
  const v = viable(res);
  const curly = v.filter((c) => has(c, 'Curly')).reduce((s, c) => s + c.pv.value, 0);
  ok(Math.abs(curly - 2 / 3) < 1e-9, `curly fraction ${curly}`);
  ok(res.classes.some((c) => c.status === 'lethal' && c.reasons.join().includes('CyO')), 'CyO/CyO lethal class');
});
test('X-linked: w females × wild-type males → red daughters, white sons', () => {
  const res = cross(ind('w[1118]', 'F'), ind('+', 'M'));
  const v = viable(res);
  eq(v.length, 2);
  const f = v.find((c) => c.sex === 'F'), m = v.find((c) => c.sex === 'M');
  ok(!has(f, 'white'), 'daughters red');
  ok(has(m, 'white eyes'), 'sons white');
  eq(f.pv.toString(), '1/2');
});
test('double balancer intercross keeps only heterozygotes', () => {
  const t = 'w[1118]; CyO/Sco; MKRS/TM6B, Tb[1]';
  const res = cross(ind(t, 'F'), ind(t, 'M'));
  const v = viable(res);
  ok(v.every((c) => !c.key.includes('CyO/CyO') && !c.key.includes('MKRS/MKRS')), 'no balancer homozygotes');
  eq(v.length, 2, 'one class per sex');
});
test('TM3, Sb/TM6B, Tb flies are ebony and Stubble Humeral Tubby', () => {
  const res = cross(ind('TM3, Sb[1]/+', 'F'), ind('TM6B, Tb[1]/+', 'M'));
  const c = viable(res).find((x) => x.key.includes('TM3') && x.key.includes('TM6B'));
  ok(c, 'class exists');
  ok(has(c, 'dark body') && has(c, 'Stubble') && has(c, 'Tubby') && has(c, 'Humeral'), JSON.stringify(c.pheno.chips));
});
test('T(2;3) segregates as a unit', () => {
  const res = cross(ind('T(2;3)CyO-TM6B, Tb[1]/betaTub60D[Pin-88K]', 'F'), ind('+', 'M'));
  const v = viable(res);
  eq(v.length, 4, '2 genotypes × 2 sexes');
  ok(v.every((c) => has(c, 'Curly') === has(c, 'Tubby')), 'Cy and Tb travel together');
  ok(v.every((c) => has(c, 'Curly') !== has(c, 'Pin')), 'Pin alternates with the translocation');
});
test('attached-X: sons take father\'s X, daughters mother\'s C(1)DX', () => {
  const res = cross(ind('C(1)DX, y[1] f[1]/Y', 'F'), ind('w[1118]/Y', 'M'));
  const v = viable(res);
  eq(v.length, 2);
  const d = v.find((c) => c.sex === 'F'), s = v.find((c) => c.sex === 'M');
  ok(has(d, 'yellow body') && has(d, 'forked'), 'daughters y f');
  ok(has(s, 'white eyes') && !has(s, 'yellow'), 'sons white, not yellow');
  ok(res.classes.some((c) => c.status === 'lethal' && c.reasons.join().includes('metafemale')), 'XXX dies');
});
test('mini-white is dose dependent', () => {
  const res = cross(ind('w[1118]; P{w[+mC]=UAS-GFP}attP2', 'F'), ind('w[1118]; P{w[+mC]=UAS-GFP}attP2', 'M'));
  ok(viable(res).every((c) => has(c, '2× mini-white')), 'homozygous → 2×');
  const res2 = cross(ind('w[1118]; P{w[+mC]=UAS-GFP}attP2', 'F'), ind('w[1118]', 'M'));
  ok(viable(res2).every((c) => has(c, '1× mini-white')), 'het → 1×');
});
test('GAL4 × UAS progeny flagged, GAL80ts noted', () => {
  const res = cross(ind('w[*]; P{w[+mC]=tubP-GAL80[ts]}20; P{UAS-mCD8::GFP.L}LL6', 'F'), ind('y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]', 'M'));
  const v = viable(res);
  ok(v.some((c) => has(c, 'Act5C-GAL4 > UAS-mCD8::GFP.L') && has(c, 'GAL80ts')), 'GAL4>UAS with GAL80ts');
});
test('y+ on CyO rescues yellow', () => {
  const p = phenotype(ind('y[1] w[*]; CyO, y[+]/+', 'M'));
  ok(!p.chips.some((c) => c.label === 'yellow body'), JSON.stringify(p.chips));
});
test('FM7c homozygous females are sterile', () => {
  const res = cross(ind('FM7c/+', 'F'), ind('FM7c', 'M'));
  ok(res.classes.some((c) => c.status === 'sterile' && c.sex === 'F'), 'sterile class');
});
test('custom recessive lethal gene removes homozygotes', () => {
  const t = 'w[1118]; myGene[KO]/CyO';
  const res = cross(ind(t, 'F'), ind(t, 'M'));
  eq(viable(res).length, 2, 'only myGene/CyO survives (per sex)');
});
test('serialize → parse round trip for every progeny class', () => {
  const res = cross(ind('y[1] w[*]; T(2;3)CyO-TM6B, Tb[1]/betaTub60D[Pin-88K]', 'F'), ind('w[1118]/Y; CyO/Sco; MKRS/TM6B, Tb[1]', 'M'));
  for (const c of viable(res)) {
    const back = ind(serializeInd(c.ind), c.sex);
    eq(indKey(back), indKey(c.ind), serializeInd(c.ind));
  }
});

// ---------- BDSC "Ch # all" mapping ----------
test('Ch maps fields directly', () => eq(chOverrides('w[1118]; P{UAS-foo}2', '1;3'), ['X', '3']));
test('Ch with Y written inside the X field', () => eq(chOverrides('Dp(1;Y)y[+]/y[1]; Df(2R)X58-12/SM5', '1;Y;2'), ['X', '2']));
test('Ch for a T(2;3) stock written as one field', () => eq(chOverrides('Df(2R)min, Pu[1]/T(2;3)ap[Xa], ap[Xa]', '2;3'), ['2']));
test('Ch that cannot be mapped falls back to guessing', () => eq(chOverrides('y[2] w[a]; l(3)*[*]/In(3R)P', '1'), []));
test('wild-type strain record becomes +', () => eq(fromRecord(5, 'Oregon-R-C', 'wt').text, '+'));
test('only a marked Y listed → male gets a wild-type X', () => {
  const r = parseParent('Dp(1;Y)Bar[S]; Df(2R)en30/SM5', { sex: 'M', overrides: ['X', '2'] });
  ok(r.ind, r.errors.join());
  eq(r.sexOpts[0].label, '+ / Dp(1;Y)Bar[S]');
});
test('attached-XY male without free Y', () => {
  const r = parseParent('C(1;Y)1, y[1]; In(3R)Antp[Ns-rv72], Antp[Ns-rv72]/TM6', { sex: 'M' });
  ok(r.ind, r.errors.join());
});

// ---------- Cross numbering (1, 1.1, 2 …) ----------
{
  let n = 0;
  const prog = (crossId) => ({ text: '+', source: { type: 'progeny', crossId } });
  const typed = () => ({ text: '+', source: { type: 'typed' } });
  const mk = (list, F = typed(), M = typed()) => {
    const c = { id: `c${++n}`, name: '', parents: { F, M } };
    numberNew(list, c);
    list.push(c);
    return c;
  };
  const scheme = () => {
    const L = [];
    const c1 = mk(L);
    const c11 = mk(L, prog(c1.id));
    const c12 = mk(L, typed(), prog(c1.id));
    const c2 = mk(L);
    const c21 = mk(L, prog(c2.id));
    return { L, c1, c11, c12, c2, c21 };
  };
  test('numbers: top level, children and siblings', () => {
    const { c1, c11, c12, c2, c21 } = scheme();
    eq([c1.no, c11.no, c12.no, c2.no, c21.no], ['1', '1.1', '1.2', '2', '2.1']);
  });
  test('numbers: mixed cross follows the female line, linked under the male line', () => {
    const { L, c11, c21 } = scheme();
    const a = mk(L, prog(c11.id), prog(c21.id));
    const b = mk(L, prog(c21.id), prog(c11.id));
    const byId = new Map(L.map((c) => [c.id, c]));
    eq([a.no, b.no], ['1.1.1', '2.1.1']);
    eq([linkOf(a, byId), linkOf(b, byId)], [c21.id, c11.id]);
  });
  test('numbers: sibling cross within one line has no link', () => {
    const { L, c11 } = scheme();
    const s = mk(L, prog(c11.id), prog(c11.id));
    eq([s.no, linkOf(s, new Map(L.map((c) => [c.id, c])))], ['1.1.1', null]);
  });
  test('numbers: deleting keeps numbers; next numbers skip those in use', () => {
    const { L, c1, c11 } = scheme();
    const rest = L.filter((c) => c !== c1);
    eq(c11.no, '1.1');
    eq(treeOwner(c11, new Map(rest.map((c) => [c.id, c]))), null);
    eq(nextNo(rest, null), '3');
    eq(nextNo([], null), '1');
    eq(nextNo(rest.filter((c) => !c.no.startsWith('1.')), '1'), '1.1');
  });
  test('numbers: changing the female parent moves the cross and its sub-tree', () => {
    const { L, c12, c21 } = scheme();
    const g = mk(L, prog(c12.id));
    c12.parents.F = prog(c21.id);
    const moved = relocate(L, c12);
    eq(moved, { from: '1.2', to: '2.1.1' });
    eq(g.no, '2.1.1.1');
    eq(relocate(L, c12), null);
  });
  test('numbers: old "Cross N" projects are converted; custom names kept', () => {
    const L = [
      { id: 'a', name: 'Cross 1', parents: { F: typed(), M: typed() } },
      { id: 'b', name: 'Cross 2', parents: { F: prog('a'), M: typed() } },
      { id: 'c', name: 'Rab5 rescue', parents: { F: typed(), M: prog('b') } },
      { id: 'd', name: 'Cross 4', parents: { F: typed(), M: typed() } },
    ];
    ok(ensureNumbers(L));
    eq(L.map((c) => c.no), ['1', '1.1', '1.1.1', '2']);
    eq(L.map((c) => c.name), ['', '', 'Rab5 rescue', '']);
    ok(!ensureNumbers(L), 'second run changes nothing');
  });
  test('numbers: natural order', () => eq(['1.10', '2', '1.2', '1'].sort(compareNo), ['1', '1.2', '1.10', '2']));
}

// ---------- Report ----------
const pass = results.filter((r) => r.ok).length;
const out = document.getElementById('out');
out.innerHTML = `<h2>${pass}/${results.length} passed</h2>` + results.map((r) =>
  `<div class="${r.ok ? 'ok' : 'fail'}">${r.ok ? '✔' : '✘'} ${r.name}${r.ok ? '' : ` — <code>${r.err.replace(/</g, '&lt;')}</code>`}</div>`).join('');
window.__testResults = { pass, total: results.length, failures: results.filter((r) => !r.ok) };
