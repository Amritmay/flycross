// Hierarchical cross numbers: 1, 1.1, 1.1.1, 2, 2.1 …
//
// Rules
// - A cross with no progeny parent is top level: one more than the highest top-level number in use.
// - A cross made from the progeny of cross N is numbered N.k (k = one more than the highest N.k in use).
// - When the two parents come from different crosses, the cross follows the FEMALE parent's line,
//   and the male parent's cross shows a link to it.
// - Numbers are assigned once. Deleting a cross does not renumber anything: its children keep their
//   numbers and show at the top of the tree. A cross is renumbered (with its sub-tree) only when the
//   cross its numbering parent came from changes.
// Every function here is pure over the list of crosses, so it can be tested on its own.

const progId = (par) => (par && par.source && par.source.type === 'progeny' ? par.source.crossId : null);

// The cross a cross is numbered under, whether or not it still exists: female's cross, else male's.
export function rawOwner(c) {
  return progId(c.parents.F) || progId(c.parents.M) || null;
}

const mapOf = (crosses) => new Map(crosses.map((c) => [c.id, c]));

// The cross it sits under in the tree: rawOwner if that cross exists and this is not a loop.
export function treeOwner(c, byId) {
  const o = byId.get(rawOwner(c));
  if (!o) return null;
  const seen = new Set();
  for (let x = o; x; x = byId.get(rawOwner(x))) {
    if (x.id === c.id) return null; // a parent taken from one of its own descendants
    if (seen.has(x.id)) break;
    seen.add(x.id);
  }
  return o.id;
}

// The other parent's cross, when it differs from the tree owner: shown there as a link.
export function linkOf(c, byId) {
  const owner = treeOwner(c, byId);
  for (const id of [progId(c.parents.F), progId(c.parents.M)]) {
    if (id && id !== owner && id !== c.id && byId.has(id)) return id;
  }
  return null;
}

export const parentPrefix = (no) => (String(no).includes('.') ? String(no).slice(0, String(no).lastIndexOf('.')) : '');

// Natural order: 1 < 1.1 < 1.2 < 1.10 < 2.
export function compareNo(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === undefined) return -1;
    if (y[i] === undefined) return 1;
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return 0;
}

// Next free number under ownerNo (null = top level), ignoring the cross excludeId.
export function nextNo(crosses, ownerNo, excludeId = null) {
  const nos = crosses.filter((c) => c.id !== excludeId && c.no).map((c) => String(c.no));
  if (!ownerNo) {
    const tops = nos.map((n) => parseInt(n, 10)).filter((n) => n > 0);
    return String(tops.length ? Math.max(...tops) + 1 : 1);
  }
  const pre = `${ownerNo}.`;
  const ks = nos.filter((n) => n.startsWith(pre) && !n.slice(pre.length).includes('.')).map((n) => parseInt(n.slice(pre.length), 10));
  return pre + (ks.length ? Math.max(...ks) + 1 : 1);
}

// Number a new cross whose parents are already set.
export function numberNew(crosses, c) {
  const byId = mapOf(crosses);
  const o = byId.get(treeOwner(c, byId));
  c.no = nextNo(crosses, o ? o.no : null, c.id);
  c.owner = rawOwner(c);
  return c.no;
}

// After a parent of c changed: if its numbering parent changed, move c and its sub-tree.
// Returns { from, to } when the number changed, else null.
export function relocate(crosses, c) {
  const r = rawOwner(c);
  if (r === (c.owner ?? null)) return null;
  c.owner = r;
  const byId = mapOf(crosses);
  const o = byId.get(treeOwner(c, byId));
  const old = String(c.no);
  if (o ? parentPrefix(old) === String(o.no) : !old.includes('.')) return null; // already in place
  const neu = nextNo(crosses, o ? o.no : null, c.id);
  for (const x of crosses) {
    if (x !== c && String(x.no).startsWith(`${old}.`)) x.no = neu + String(x.no).slice(old.length);
  }
  c.no = neu;
  return { from: old, to: neu };
}

// Give every cross a number from scratch, in creation order, parents before children.
export function renumberAll(crosses) {
  const byId = mapOf(crosses);
  for (const c of crosses) delete c.no;
  const assign = (c, stack) => {
    if (c.no) return;
    const o = byId.get(treeOwner(c, byId));
    if (o && !stack.has(o.id)) assign(o, new Set([...stack, c.id]));
    c.no = nextNo(crosses, o && o.no ? o.no : null, c.id);
    c.owner = rawOwner(c);
  };
  for (const c of crosses) assign(c, new Set());
}

// Bring a loaded project up to date. Projects from before numbering had names "Cross N": those
// become plain numbers (the name is cleared); any other name is kept as the cross's label.
// Also repairs missing or duplicate numbers. Returns true when anything changed.
export function ensureNumbers(crosses) {
  const nos = crosses.map((c) => c.no);
  const bad = nos.some((n) => !n) || new Set(nos).size !== nos.length;
  if (!bad) return false;
  for (const c of crosses) {
    if (!c.no && /^Cross \d+$/.test((c.name || '').trim())) c.name = '';
  }
  renumberAll(crosses);
  return true;
}

export const crossLabel = (c) => `Cross ${c.no}${c.name ? ` · ${c.name}` : ''}`;
