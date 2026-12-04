// Cross engine: gametes → zygotes → merge identical genotypes → lethality → ratios.
// Assumptions (v1): chromosomes segregate as intact units (no female recombination yet),
// independent assortment except 2;3 translocations, which segregate as one unit.
import { hinfo, hkey } from './elements.js';
import { phenotype } from './phenotype.js';
import { indKey } from './parser.js';

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
export class Frac {
  constructor(n, d = 1) {
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    this.n = n / g; this.d = d / g;
  }
  add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
  div(o) { return new Frac(this.n * o.d, this.d * o.n); }
  get value() { return this.n / this.d; }
  toString() { return this.d === 1 ? `${this.n}` : `${this.n}/${this.d}`; }
}
const HALF = new Frac(1, 2);
const CHRS = ['X', '2', '3', '4'];

export function gametes(ind) {
  let list = [{ g: {}, p: new Frac(1) }];
  for (const c of CHRS) {
    const next = [];
    for (const it of list) for (const h of ind[c]) next.push({ g: { ...it.g, [c]: h }, p: it.p.mul(HALF) });
    list = next;
  }
  // 2;3 translocations: only alternate segregation gives balanced (viable) gametes.
  list = list.filter((it) => hinfo(it.g['2']).link === !!it.g['3'].half);
  const total = list.reduce((s, it) => s.add(it.p), new Frac(0));
  const merged = new Map();
  for (const it of list) {
    const k = CHRS.map((c) => hkey(it.g[c])).join(';');
    const p = it.p.div(total);
    if (merged.has(k)) merged.get(k).p = merged.get(k).p.add(p);
    else merged.set(k, { g: it.g, p, key: k });
  }
  return [...merged.values()];
}

function homRank(h) {
  const i = hinfo(h);
  if (i.sexType === 'Y' || i.sexType === '0') return 9;
  if (h.half) return 4;
  if (!h.els.length) return 3;
  if (i.isBal) return 2;
  return 1;
}
function sortPair(pair) {
  return pair.slice().sort((a, b) => homRank(a) - homRank(b) || (hkey(a) < hkey(b) ? -1 : hkey(a) > hkey(b) ? 1 : 0));
}

export function keyLabel(k) {
  const i = k.indexOf(':');
  const t = k.slice(0, i), v = k.slice(i + 1);
  if (t === 'fs') return v === 'snX2' ? 'sn[X2]' : v;
  return v;
}

function sexOf(z) {
  const a = hinfo(z.X[0]), b = hinfo(z.X[1]);
  const dose = a.xDose + b.xDose;
  const y = a.hasY || b.hasY;
  if (dose === 2) return { sex: 'F' };
  if (dose === 1) return { sex: 'M', xo: !y };
  if (dose === 0) return { sex: 'M', lethal: 'no X chromosome (nullo-X)' };
  return { sex: 'F', lethal: 'three X doses (metafemale)' };
}

export function evaluate(z, si) {
  const reasons = [];
  const sterile = [];
  if (si.lethal) reasons.push(si.lethal);
  const xH = z.X.map(hinfo).filter((h) => h.xDose > 0);
  if (xH.length) {
    for (const k of xH[0].lethal) {
      if (xH.every((h) => h.lethal.has(k))) reasons.push(si.sex === 'M' ? `${keyLabel(k)} hemizygous` : `${keyLabel(k)} homozygous`);
    }
    if (si.sex === 'F') {
      for (const k of xH[0].sterile) if (xH.every((h) => h.sterile.has(k))) sterile.push(`female-sterile (${keyLabel(k)} homozygous)`);
    }
  }
  if (si.sex === 'M' && si.xo) sterile.push('XO male (no Y): sterile');
  for (const c of ['2', '3', '4']) {
    const [a, b] = z[c].map(hinfo);
    const shared = [...a.lethal].filter((k) => b.lethal.has(k));
    // A homozygous balancer already explains death; don't also list the markers it carries.
    const balShared = shared.filter((k) => k.startsWith('bal:'));
    for (const k of balShared.length ? balShared : shared) reasons.push(`${keyLabel(k)} homozygous`);
  }
  const r = [...new Set(reasons)];
  return { status: r.length ? 'lethal' : sterile.length ? 'sterile' : 'viable', reasons: r, sterile };
}

export function cross(mother, father) {
  const gm = gametes(mother);
  const gp = gametes(father);
  const map = new Map();
  for (const a of gm) {
    for (const b of gp) {
      const z = {};
      for (const c of CHRS) z[c] = [a.g[c], b.g[c]];
      const si = sexOf(z);
      z.sex = si.sex;
      for (const c of CHRS) z[c] = sortPair(z[c]);
      const p = a.p.mul(b.p);
      const k = indKey(z);
      if (map.has(k)) { map.get(k).p = map.get(k).p.add(p); continue; }
      const ev = evaluate(z, si);
      map.set(k, { key: k, ind: z, p, sex: si.sex, ...ev });
    }
  }
  const classes = [...map.values()];
  const viableTotal = classes.filter((c) => c.status !== 'lethal').reduce((s, c) => s.add(c.p), new Frac(0));
  for (const c of classes) {
    c.pheno = phenotype(c.ind);
    c.pv = c.status !== 'lethal' && viableTotal.n ? c.p.div(viableTotal) : null;
  }
  classes.sort((x, y) =>
    (x.status === 'lethal') - (y.status === 'lethal') ||
    (x.sex === 'M') - (y.sex === 'M') ||
    y.p.value - x.p.value ||
    (x.key < y.key ? -1 : 1));
  return { classes, viableTotal, gametesF: gm.length, gametesM: gp.length };
}
