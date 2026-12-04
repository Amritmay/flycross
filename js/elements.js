// Element classification: turns one genotype token (e.g. "w[1118]", "TM6B",
// "P{w[+mC]=UAS-GFP}attP2", "Df(2L)ED123") into a description the engine can use.
import {
  BALANCER_INDEX, DOMINANT, RECESSIVE, GENE_CHR, LANDING_SITES,
  dominantIdFor, recessiveIdFor, cytoChr, normChr,
} from './knowledge.js';

let ctx = { library: [], flags: {} };
const cache = new Map();
const hcache = new Map();

export function setContext(library, flags) {
  ctx = { library: library || [], flags: flags || {} };
  cache.clear();
  hcache.clear();
}

export function libraryEntry(raw) {
  return ctx.library.find((g) => g.symbol === raw) || null;
}

export function info(raw) {
  let e = cache.get(raw);
  if (!e) { e = classify(raw); cache.set(raw, e); }
  return e;
}

function matchClose(s, i) {
  const open = s[i];
  const close = { '[': ']', '{': '}', '(': ')' }[open];
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === open) d++;
    else if (s[j] === close) { d--; if (d === 0) return j; }
  }
  return -1;
}

function topLevelIndex(s, ch) {
  let d = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if ('[{('.includes(c)) d++;
    else if (']})'.includes(c)) d = Math.max(0, d - 1);
    else if (d === 0 && c === ch) return i;
  }
  return -1;
}

export function rolesOf(c) {
  const roles = [];
  if (/lexAop|LexAop|lexO\b|LexO\b/i.test(c)) roles.push('LexAop');
  else if (/lexA/i.test(c)) roles.push('LexA');
  if (/QUAS/.test(c)) roles.push('QUAS');
  else if (/(^|[-_.])QF2?(w)?($|[-_.])/.test(c)) roles.push('QF');
  if (/GAL80/i.test(c)) roles.push(/ts/.test(c) ? 'GAL80ts' : 'GAL80');
  else if (/GAL4[.-]?DBD|(^|[.-])DBD($|[.-])/i.test(c)) roles.push('GAL4-DBD');
  else if (/p65[.-]?AD|VP16[.-]?AD|(^|[.-])AD($|[.-])/.test(c)) roles.push('GAL4-AD');
  else if (/GAL4/i.test(c) && !/^UAS/i.test(c)) roles.push('GAL4');
  if (/UAS|TRiP|VALIUM/i.test(c) && !roles.some((r) => r.startsWith('GAL4'))) roles.push('UAS');
  if (/(^|[-_.])FLP|FLPo|Flp/.test(c) && !/FRT/.test(c)) roles.push('FLP');
  if (/Cas9/i.test(c)) roles.push('Cas9');
  return roles;
}

const FP_RE = /(GFP|YFP|RFP|CFP|mCherry|Cherry|Venus|Tomato|dsRed|DsRed|mKate|BFP|mNeon)/i;
const SHORTHAND_RE = /(GAL4|GAL80|UAS|lexA|LexA|QF|QUAS|Cas9|RNAi|GFP|RFP|YFP|mCherry|lacZ|FLP|gRNA|sgRNA)/;

function vote(e, chr, w) {
  const c = normChr(chr);
  if (!c) return;
  e.votes[c] = (e.votes[c] || 0) + w;
}

function blank(raw) {
  return {
    raw, kind: 'unknown', votes: {}, dom: [], rec: [], lethal: [], sterile: [], roles: [],
    mw: 0, rescue: [], fullRescue: [], fluor: null, sexType: null, implied: [], bal: null, t23: false,
    lib: null, gene: null, allele: null, construct: null, ins: null,
  };
}

function alleleProps(e, gene, allele) {
  e.gene = gene; e.allele = allele;
  if (GENE_CHR[gene]) vote(e, GENE_CHR[gene], 3);
  const lm = /^l\((\d|[1-4][LR]*)\)/.exec(gene);
  if (lm) { vote(e, lm[1], 6); e.lethal.push('l:' + e.raw); }
  if ((allele || '').startsWith('+')) {
    if (RECESSIVE[gene]) e.fullRescue.push(gene);
    return;
  }
  const d = dominantIdFor(gene, allele);
  if (d) {
    e.dom.push(d);
    if (DOMINANT[d].homLethal) e.lethal.push('dom:' + d);
    if (DOMINANT[d].chr) vote(e, DOMINANT[d].chr, 4);
  }
  const r = recessiveIdFor(gene, allele);
  if (r) {
    e.rec.push({ id: r, allele: allele || '' });
    vote(e, RECESSIVE[r].chr, 2);
  }
  if (gene === 'sn' && allele === 'X2') e.sterile.push('fs:snX2');
  if (r === 'dm') e.sterile.push('fs:dm');
}

function classify(raw) {
  const e = blank(raw);
  const flag = ctx.flags[raw] || {};

  const lib = libraryEntry(raw);
  if (lib) {
    e.kind = 'custom'; e.lib = lib; e.gene = raw;
    vote(e, lib.chr, 20);
    if (lib.lethal) e.lethal.push('custom:' + raw);
    if (lib.role) e.roles.push(lib.role);
    if (lib.miniWhite) e.mw = 1;
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  if (raw === '+') { e.kind = 'wt'; return e; }
  if (raw === '0' || raw === 'O') { e.kind = 'sexchr'; e.sexType = '0'; return e; }

  // Y chromosomes (plain, marked, Dp(1;Y)...)
  if (raw === 'Y' || /^Dp\([^)]*;Y\)/.test(raw) || /^(?:B\[S\]|Bar\[S\]|y\[\+\]|w\[\+\]|v\[\+\])+Y(?:y\[\+\])?$/.test(raw)) {
    e.kind = 'sexchr'; e.sexType = 'Y';
    if (/B\[S\]|Bar\[S\]/.test(raw)) e.dom.push('Bar');
    for (const g of ['y', 'w', 'v']) if (raw.includes(g + '[+')) e.fullRescue.push(g);
    return e;
  }
  if (raw === 'X^Y' || /^C\(1;Y\)/.test(raw)) { e.kind = 'sexchr'; e.sexType = 'XY'; vote(e, 'X', 10); return e; }
  if (raw === 'X^X' || /^C\(1\)/.test(raw)) { e.kind = 'sexchr'; e.sexType = 'XX'; vote(e, 'X', 10); return e; }

  const bal = BALANCER_INDEX[raw] || BALANCER_INDEX[raw.toLowerCase()];
  if (bal) {
    e.kind = 'balancer'; e.bal = bal; e.implied = bal.core; e.t23 = !!bal.t23;
    vote(e, bal.chr, 12);
    if (bal.homLethal) e.lethal.push('bal:' + bal.name);
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  // Transgenes: P{...}, PBac{...}, Mi{...}, M{...}, TI{...} ...
  const tm = /^([A-Za-z]+)\{/.exec(raw);
  if (tm) {
    const open = tm[1].length;
    const close = matchClose(raw, open);
    const content = close > 0 ? raw.slice(open + 1, close) : raw.slice(open + 1);
    const ins = close > 0 ? raw.slice(close + 1) : '';
    const eq = topLevelIndex(content, '=');
    const markerSrc = eq >= 0 ? content.slice(0, eq) : content;
    const construct = eq >= 0 ? content.slice(eq + 1) : content;
    e.kind = 'transgene'; e.construct = construct; e.ins = ins; e.prefix = tm[1];
    for (const m of markerSrc.matchAll(/([A-Za-z]+)\[\+([^\]]*)\]/g)) {
      if (m[1] === 'w') e.mw += 1; else e.rescue.push(m[1]);
    }
    const fp3 = /(RFP|GFP|YFP|CFP|DsRed|dsRed)\[(?:E\.)?3xP3/.exec(markerSrc) || /3xP3-?(RFP|GFP|EGFP|YFP|DsRed|dsRed)/.exec(content);
    if (fp3) e.fluor = '3xP3-' + fp3[1] + ' (eyes)';
    e.roles = rolesOf(construct);
    // Insertion site → chromosome
    const site = /(su\(Hw\)attP\d+|attP\d+|VK\d+|ZH-\w+)/.exec(ins);
    if (site && LANDING_SITES[site[1]]) vote(e, LANDING_SITES[site[1]], 8);
    const cyto = /^(\d{1,3})[A-F]/.exec(ins);
    if (cyto) vote(e, cytoChr(+cyto[1]), 4);
    if (ins === 'X') vote(e, 'X', 3);
    const ig = /^([^[\]]+)\[/.exec(ins);
    if (ig && GENE_CHR[ig[1]]) vote(e, GENE_CHR[ig[1]], 3);
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  // Aberrations: Df(2L)..., In(1)..., T(2;3)..., Dp(?;2)..., R(1)...
  const am = /^(Df|Dp|In|Tp|T|R|LS|DS|Ab)\(([^)]*)\)/.exec(raw);
  if (am) {
    e.kind = 'aberration'; e.abType = am[1];
    const parts = am[2].split(';').map((s) => s.trim());
    const pick = am[1] === 'Dp' && parts.length > 1 ? parts[parts.length - 1] : parts[0];
    vote(e, pick, 8);
    if (am[1] === 'Df') e.lethal.push('df:' + raw);
    if (/^T\(2;3\)/.test(raw)) { e.t23 = true; vote(e, '2', 4); }
    if (/Xa/.test(raw)) { e.dom.push('Xa'); e.lethal.push('dom:Xa'); }
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  // gene[allele]
  const bi = raw.indexOf('[');
  if (bi > 0 && matchClose(raw, bi) === raw.length - 1) {
    e.kind = 'allele';
    alleleProps(e, raw.slice(0, bi), raw.slice(bi + 1, -1));
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  // Lab shorthand transgenes: "elav-GAL4", "UAS-mCherry", "nos-Cas9"
  if (SHORTHAND_RE.test(raw) && !GENE_CHR[raw]) {
    e.kind = 'transgene'; e.construct = raw; e.ins = ''; e.shorthand = true;
    e.roles = rolesOf(raw);
    if (flag.lethal) e.lethal.push('flag:' + raw);
    return e;
  }

  // Bare symbol: treat as gene with unspecified allele ("Sb", "w", "cn", "Sco")
  e.kind = 'allele';
  alleleProps(e, raw, '');
  if (flag.lethal) e.lethal.push('flag:' + raw);
  return e;
}

// ---------- Homolog-level info (cached) ----------

export function hkey(h) {
  if (h.half) return '§' + h.els[0].raw;
  return h.els.length ? h.els.map((x) => x.raw).join(' ') : '+';
}

export function isWt(h) { return !h.half && h.els.length === 0; }

export function hinfo(h) {
  const k = hkey(h);
  let r = hcache.get(k);
  if (r) return r;
  const vis = h.els.map((x) => info(x.raw));
  const implied = [];
  for (const v of vis) for (const c of v.implied) implied.push(info(c));
  const all = [...vis, ...implied];
  const balEl = vis.find((v) => v.kind === 'balancer');
  r = {
    key: k, half: !!h.half, vis, all,
    isBal: !!balEl, bal: balEl ? balEl.bal : null,
    link: vis.some((v) => v.t23),
    dom: new Set(), rec: new Map(), lethal: new Set(), sterile: new Set(),
    mw: 0, rescue: new Set(), fullRescue: new Set(), roles: [], fluor: [], custom: [],
    sexType: 'X', xDose: 1, hasY: false,
  };
  for (const v of all) {
    v.dom.forEach((d) => r.dom.add(d));
    for (const x of v.rec) {
      if (!r.rec.has(x.id)) r.rec.set(x.id, []);
      r.rec.get(x.id).push(x.allele);
    }
    v.lethal.forEach((l) => r.lethal.add(l));
    v.sterile.forEach((l) => r.sterile.add(l));
    r.mw += v.mw;
    v.rescue.forEach((g) => r.rescue.add(g));
    v.fullRescue.forEach((g) => r.fullRescue.add(g));
    if (v.fluor) r.fluor.push(v.fluor);
    if (v.kind === 'custom') r.custom.push(v);
    if (v.sexType) r.sexType = v.sexType;
  }
  for (const v of vis) for (const role of v.roles) r.roles.push({ role, name: v.construct || v.raw, raw: v.raw, onBal: r.isBal });
  r.xDose = { X: 1, XX: 2, XY: 1, Y: 0, 0: 0 }[r.sexType];
  r.hasY = r.sexType === 'Y' || r.sexType === 'XY';
  // Fluorescent balancers (Kr>GFP, twi>GFP, Dfd-YFP, Act-GFP ...)
  if (r.isBal) {
    const tg = vis.filter((v) => v.kind === 'transgene');
    const drv = tg.find((v) => v.roles.includes('GAL4'));
    const rsp = tg.find((v) => v.roles.includes('UAS') && FP_RE.test(v.construct));
    if (drv && rsp) {
      const short = drv.construct.replace(/GAL4[-.]?/, '').replace(/\..*$/, '').replace(/-$/, '') || drv.construct;
      r.fluor.push(`${short}>GFP balancer`);
    } else {
      for (const v of tg) {
        if (/Dfd/.test(v.construct) && /YFP/i.test(v.construct)) r.fluor.push('Dfd-YFP balancer');
        else if (FP_RE.test(v.construct) && !v.roles.length) r.fluor.push(`${v.construct} balancer`);
      }
    }
  }
  hcache.set(k, r);
  return r;
}
