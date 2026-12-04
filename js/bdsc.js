// BDSC stock-number lookup against the bundled snapshot (data/bdsc/, built by tools/update_bdsc.py).
// Each shard holds 1000 stock numbers: { "4414": [genotype, "Ch # all"], ... }.
// "Ch # all" (e.g. "1;2", "1;Y;3") tells which chromosome each ";" field is on.
import { splitTop, parseStock } from './parser.js';
import { extendGeneChr } from './knowledge.js';

const BASE = new URL('../data/bdsc/', import.meta.url);
const shards = new Map();
let metaP = null;

export function loadMeta() {
  if (!metaP) metaP = fetch(new URL('meta.json', BASE)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return metaP;
}

// Gene → chromosome table derived from the snapshot; improves chromosome guesses for typed genotypes.
let genesP = null;
export function loadGeneMap() {
  if (!genesP) {
    genesP = fetch(new URL('genes.json', BASE)).then((r) => (r.ok ? r.json() : null))
      .then((g) => (g ? extendGeneChr(g) : 0)).catch(() => 0);
  }
  return genesP;
}

async function shard(k) {
  if (!shards.has(k)) {
    shards.set(k, fetch(new URL(`s${k}.json`, BASE)).then((r) => {
      if (r.status === 404) return {};
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }));
  }
  try { return await shards.get(k); } catch (e) { shards.delete(k); throw e; }
}

const CH = { 1: 'X', X: 'X', Y: 'Y', 2: '2', 3: '3', 4: '4' };
const ORDER = { X: 0, Y: 1, 2: 2, 3: 3, 4: 4 };

function fieldsOf(gt) {
  const parts = splitTop(gt, [';']).map((s) => s.trim());
  while (parts.length && !parts[parts.length - 1]) parts.pop();
  while (parts.length && !parts[0]) parts.shift();
  return parts;
}

// Map "Ch # all" onto the genotype's ";" fields. Returns overrides or [] (= let the parser guess).
export function chOverrides(gt, ch) {
  const fields = fieldsOf(gt);
  const chs = String(ch || '').split(';').map((x) => CH[x.trim()]).filter(Boolean); // drops f, mt, U
  if (!chs.length || !fields.length) return [];
  const hasT23 = /T\(2;3\)/.test(gt) || /CyO-TM6B|SM6a-TM6B|TSTL/.test(gt);
  const cands = [chs, chs.filter((c) => c !== 'Y')];
  if (hasT23) cands.push(chs.filter((c) => c !== '3'), chs.filter((c) => c !== '3' && c !== 'Y'));
  for (const c of cands) {
    if (c.length !== fields.length) continue;
    if (!c.every((x, i) => i === 0 || ORDER[x] > ORDER[c[i - 1]])) continue;
    const ov = c.slice();
    if (parseStock(gt, ov).errors.length) continue;
    return ov;
  }
  return [];
}

export function fromRecord(num, gt, ch) {
  if (ch === 'wt') return { stock: num, text: '+', overrides: [], strain: gt, ch };
  return { stock: num, text: gt, overrides: chOverrides(gt, ch), ch };
}

// Resolves to a record, or null if the stock is not in the snapshot. Rejects on network errors.
export async function lookupStock(input) {
  const n = parseInt(String(input).replace(/^\s*(BDSC|BL|#)\s*/i, ''), 10);
  if (!(n > 0)) return null;
  const k = Math.floor(n / 1000);
  const meta = await loadMeta();
  if (meta && !meta.shards.includes(k)) return null; // no stocks in that number range
  const d = await shard(k);
  const e = d[String(n)];
  return e ? fromRecord(n, e[0], e[1]) : null;
}

export const bdscUrl = (n) => `https://bdsc.indiana.edu/Home/Search?presearch=${encodeURIComponent(n)}`;
export const flybaseUrl = (n) => `https://flybase.org/reports/FBst${String(n).padStart(7, '0')}`;
