// Genotype parser for BDSC / FlyBase-style strings.
//   ";"  separates chromosomes (X ; 2 ; 3 ; 4 — wild-type chromosomes are usually omitted)
//   "/"  separates homologs (a chromosome written once is homozygous)
//   " " or ", " separates elements on one homolog
// Fields are mapped to chromosomes by evidence (balancers, landing sites, known genes,
// user-defined genes), or by position when all four are written. Users can override.
import { info, hinfo, hkey, isWt } from './elements.js';

export const SLOTS = ['X', 'Y', '2', '3', '4'];
const AUTOS = ['2', '3', '4'];

export function splitTop(s, seps) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if ('[{('.includes(ch)) depth++;
    else if (']})'.includes(ch)) depth = Math.max(0, depth - 1);
    if (depth === 0 && seps.includes(ch)) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseHomolog(str) {
  const s = (str || '').trim();
  if (!s || s === '+') return { els: [] };
  const els = [];
  let cur = '', acc = '', tokSep = '', depth = 0;
  const push = () => {
    if (cur && cur !== '+') els.push({ raw: cur, sep: els.length ? (tokSep.includes(',') ? ', ' : ' ') : '' });
    cur = '';
  };
  for (const ch of s) {
    if (depth === 0 && (ch === ' ' || ch === ',')) { if (cur) push(); acc += ch; continue; }
    if (!cur) { tokSep = acc; acc = ''; }
    if ('[{('.includes(ch)) depth++;
    else if (']})'.includes(ch)) depth = Math.max(0, depth - 1);
    cur += ch;
  }
  push();
  return { els };
}

export function homologText(h) {
  if (h.half) return '';
  if (!h.els.length) return '+';
  return h.els.map((e, i) => (i ? e.sep || ' ' : '') + e.raw).join('');
}

const WT = () => ({ els: [] });
const PLAIN_Y = () => ({ els: [{ raw: 'Y', sep: '' }] });

function bracketWarnings(text) {
  const w = [];
  for (const [o, c] of [['[', ']'], ['{', '}'], ['(', ')']]) {
    let d = 0;
    for (const ch of text) { if (ch === o) d++; else if (ch === c) d--; }
    if (d !== 0) w.push(`Unbalanced "${o}${c}" brackets — check the genotype text.`);
  }
  return w;
}

function fieldVotes(homs) {
  const v = {};
  let yish = 0, nonEmpty = 0;
  for (const h of homs) {
    if (!h.els.length) continue;
    nonEmpty++;
    const hi = hinfo(h);
    if (hi.sexType === 'Y' || hi.sexType === '0') { yish++; continue; }
    for (const e of h.els) {
      const inf = info(e.raw);
      for (const [c, w] of Object.entries(inf.votes)) v[c] = (v[c] || 0) + w;
    }
  }
  const yOnly = nonEmpty > 0 && yish === nonEmpty;
  if (yish && !yOnly) v.X = (v.X || 0) + 10;
  return { votes: v, yOnly };
}

// Choose a strictly increasing slot for each field maximising total evidence.
function assignSlots(fields, overrides) {
  const n = fields.length;
  const score = (f, s) => {
    const fld = fields[f];
    const ov = overrides[f];
    if (ov) return ov === SLOTS[s] ? 1e6 : -Infinity;
    if (SLOTS[s] === 'Y') return fld.yOnly ? 100 : -Infinity;
    if (fld.yOnly) return SLOTS[s] === 'X' ? 50 : -Infinity;
    return fld.votes[SLOTS[s]] || 0;
  };
  const nonY = fields.filter((f) => !f.yOnly).length;
  const positional = nonY === 4 && !overrides.some(Boolean);
  let best = -Infinity, bestTuples = [];
  const rec = (f, start, acc, tot) => {
    if (f === n) {
      if (tot > best) { best = tot; bestTuples = [acc.slice()]; }
      else if (tot === best) bestTuples.push(acc.slice());
      return;
    }
    for (let s = start; s < SLOTS.length; s++) {
      let sc = score(f, s);
      if (positional && !fields[f].yOnly) {
        const want = ['X', '2', '3', '4'][fields.slice(0, f).filter((x) => !x.yOnly).length];
        sc = SLOTS[s] === want ? 1e5 : -Infinity;
      }
      if (sc === -Infinity) continue;
      acc.push(s);
      rec(f + 1, s + 1, acc, tot + sc);
      acc.pop();
    }
  };
  rec(0, 0, [], 0);
  if (!bestTuples.length) return null;
  const chosen = bestTuples[0];
  return fields.map((f, i) => {
    const alts = new Set(bestTuples.map((t) => t[i]));
    const slot = SLOTS[chosen[i]];
    const ownBest = Object.entries(f.votes).sort((a, b) => b[1] - a[1])[0];
    const conflict = !overrides[i] && ownBest && ownBest[1] >= 6 && ownBest[0] !== slot && !f.yOnly;
    return { slot, uncertain: !overrides[i] && alts.size > 1, conflict, positional };
  });
}

// Parse a stock / genotype string into chromosome lists (not yet resolved to an individual).
export function parseStock(text, overrides = []) {
  const res = { fields: [], warnings: [], errors: [], sexList: [], auto: {} };
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (!t) { res.errors.push('Empty genotype.'); return res; }
  res.warnings.push(...bracketWarnings(t));
  let parts = splitTop(t, [';']).map((s) => s.trim());
  while (parts.length && !parts[parts.length - 1]) parts.pop();
  while (parts.length && !parts[0]) parts.shift();
  const fields = parts.map((p) => {
    const homs = splitTop(p || '+', ['/']).map((s) => parseHomolog(s));
    const { votes, yOnly } = fieldVotes(homs);
    return { text: p || '+', homs, votes, yOnly };
  });
  if (fields.filter((f) => !f.yOnly).length > 4) {
    res.errors.push('More than four chromosome fields (X; 2; 3; 4) — check the ";" separators.');
    return res;
  }
  const asg = assignSlots(fields, overrides);
  if (!asg) {
    res.errors.push('Chromosome assignment impossible: fields must be in the order X ; 2 ; 3 ; 4.');
    res.fields = fields.map((f) => ({ text: f.text, slot: null }));
    return res;
  }
  fields.forEach((f, i) => Object.assign(f, asg[i]));
  res.fields = fields.map((f, i) => ({ text: f.text, slot: f.slot, uncertain: f.uncertain, conflict: f.conflict, override: overrides[i] || null }));
  for (const f of fields) {
    if (f.conflict) res.warnings.push(`"${f.text}" looks like chromosome ${Object.entries(f.votes).sort((a, b) => b[1] - a[1])[0][0]} but is placed on ${f.slot}. Fix with the chromosome selector if needed.`);
  }

  const bySlot = {};
  for (const f of fields) bySlot[f.slot] = f.homs;
  res.sexList = [...(bySlot.X || []), ...(bySlot.Y || [])];
  if (!res.sexList.length) res.sexList = [WT()];
  for (const c of AUTOS) {
    let hs = bySlot[c] ? bySlot[c].slice() : [WT()];
    if (hs.length > 2) {
      res.warnings.push(`Chromosome ${c} lists ${hs.length} homologs; only the first two are used.`);
      hs = hs.slice(0, 2);
    }
    res.auto[c] = hs;
  }
  // 2;3 translocations: the chromosome-3 half travels with the chromosome-2 homolog.
  const tIdx = res.auto['2'].findIndex((h) => hinfo(h).link);
  if (tIdx >= 0) {
    const tHom = res.auto['2'][tIdx];
    const tEl = tHom.els.find((e) => info(e.raw).t23);
    const half = { half: true, els: [{ raw: tEl.raw, sep: '' }] };
    const others = (bySlot['3'] || []).filter((h) => !h.els.some((e) => info(e.raw).t23));
    res.auto['3'] = [half, others[0] || WT()];
    if (res.auto['2'].length === 1) res.auto['2'] = [tHom, WT()];
  }
  // Any autosome given once is homozygous
  for (const c of AUTOS) if (res.auto[c].length === 1) res.auto[c] = [res.auto[c][0], res.auto[c][0]];
  return res;
}

function viableHemizygous(h) {
  return hinfo(h).lethal.size === 0;
}

// Possible sex-chromosome constitutions for an individual of the given sex.
export function sexOptions(list, sex) {
  const uniq = [];
  for (const h of list) if (!uniq.some((u) => hkey(u) === hkey(h))) uniq.push(h);
  const cands = uniq.map((h) => ({ h, implicit: false }));
  if (!uniq.some((h) => hinfo(h).hasY)) cands.push({ h: PLAIN_Y(), implicit: true });
  // BDSC may list only a marked Y (e.g. "Dp(1;Y)Bar[S]; ..."): the X is then wild type.
  if (!uniq.some((h) => hinfo(h).xDose > 0)) cands.push({ h: WT(), implicit: true });
  // Attached-XY males (C(1;Y)) carry no free Y: allow an implicit nullo partner.
  if (uniq.some((h) => hinfo(h).sexType === 'XY') && !uniq.some((h) => hinfo(h).sexType === '0')) {
    cands.push({ h: { els: [{ raw: '0', sep: '' }] }, implicit: true });
  }
  const xTypes = cands.filter((c) => hinfo(c.h).sexType === 'X');
  const opts = [];
  for (let i = 0; i < cands.length; i++) {
    for (let j = i; j < cands.length; j++) {
      const a = cands[i], b = cands[j];
      if (i === j && !(hinfo(a.h).sexType === 'X' && xTypes.length === 1)) continue;
      const ia = hinfo(a.h), ib = hinfo(b.h);
      if (ia.xDose === 0 && ib.xDose === 0) continue;
      const dose = ia.xDose + ib.xDose;
      const hasY = ia.hasY || ib.hasY;
      let ok = false, rank = (a.implicit || b.implicit) ? 5 : 0;
      if (sex === 'F' && dose === 2) {
        ok = true;
        if (i === j) rank += 2;
        if ((ia.sexType === 'XX' || ib.sexType === 'XX') && !hasY) rank += 3;
      }
      if (sex === 'M' && dose === 1) {
        ok = true;
        if (!hasY) rank += 8; // XO male, sterile
        const xh = ia.xDose ? a.h : b.h;
        if (!viableHemizygous(xh)) rank += 10;
      }
      if (!ok) continue;
      // canonical order: X-bearing first, Y-bearing second
      let pair = [a.h, b.h];
      if (sex === 'M' && hinfo(pair[0]).xDose === 0) pair = [pair[1], pair[0]];
      if (sex === 'F' && hinfo(pair[0]).sexType === 'Y') pair = [pair[1], pair[0]];
      opts.push({ pair, rank, label: pair.map((h) => homologText(h)).join(' / ') });
    }
  }
  opts.sort((x, y) => x.rank - y.rank);
  return opts;
}

// Parse text into an individual of the given sex.
export function parseParent(text, { sex, overrides = [], sexChoice = 0 } = {}) {
  const st = parseStock(text, overrides);
  const out = { ...st, sexOpts: [], ind: null };
  if (st.errors.length) return out;
  out.sexOpts = sexOptions(st.sexList, sex);
  if (!out.sexOpts.length) {
    out.errors.push(sex === 'F'
      ? 'No female can carry these sex chromosomes (needs two X doses, e.g. X/X or C(1)DX/Y).'
      : 'No male can carry these sex chromosomes (needs exactly one X, e.g. X/Y). Add the male\'s X explicitly.');
    return out;
  }
  const choice = out.sexOpts[Math.min(sexChoice, out.sexOpts.length - 1)];
  out.ind = { sex, X: choice.pair, 2: st.auto['2'], 3: st.auto['3'], 4: st.auto['4'] };
  return out;
}

// ---------- Serialization ----------

function pairText(a, b) {
  const ta = homologText(a), tb = homologText(b);
  if (hkey(a) === hkey(b)) return ta;
  return `${ta}/${tb}`;
}

// Full four-field text (X ; 2 ; 3 ; 4) that parses back to the same individual.
export function serializeInd(ind) {
  const [a, b] = ind.X;
  let x;
  if (ind.sex === 'M') x = `${homologText(a)}/${homologText(b)}`;
  else x = pairText(a, b);
  const f = [x, pairText(...ind['2'])];
  const c3 = ind['3'].filter((h) => !h.half);
  f.push(c3.length === 1 ? homologText(c3[0]) : pairText(...c3));
  f.push(pairText(...ind['4']));
  return f.join('; ');
}

export function indKey(ind) {
  // Homolog order is irrelevant (except X/Y in males, which is fixed X-first).
  return [ind.sex, ...['X', '2', '3', '4'].map((c) => {
    const ks = ind[c].map(hkey);
    return (c === 'X' && ind.sex === 'M' ? ks : ks.slice().sort()).join('/');
  })].join(';');
}

export { isWt, hkey };
