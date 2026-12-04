// Project state: crosses (a tree via progeny-derived parents), gene library, styles, saved stocks.
const KEY = 'flycross.project.v1';

export const uid = () => Math.random().toString(36).slice(2, 10);

export function newParent(text = '') {
  return { text, overrides: [], sexChoice: 0, source: { type: 'typed' } };
}

// no: hierarchical number (see numbering.js); owner: id of the cross it is numbered under;
// name: optional label the user adds after the number.
export function newCross(no = '1', owner = null) {
  return { id: uid(), no, owner, name: '', parents: { F: newParent(), M: newParent() }, notes: '', created: Date.now() };
}

// A first visit starts with one empty cross and no genes of interest.
export function newProject() {
  const c = newCross('1');
  return {
    version: 1,
    crosses: [c],
    activeId: c.id,
    library: [],
    styles: {},
    flags: {},
    stocks: [],
    ui: { sex: 'all', showLethal: false, group: false, n: '', notation: 'inline', raw: false },
  };
}

export const store = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* quota / private mode */ }
  },
};

// Share links: project JSON → base64url in the URL hash.
export function encodeProject(p) {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeProject(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Earlier versions opened on a demo cross. A saved project that is still exactly that
// untouched demo holds no work of the user's, so it is replaced by an empty project.
const DEMO_F = 'w[1118]; myGene[KO]/CyO; UAS-myGene';
const DEMO_M = 'y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]';
export function isUntouchedDemo(p) {
  if (!p || p.crosses?.length !== 1 || p.stocks?.length) return false;
  const [c] = p.crosses;
  const syms = (p.library || []).map((g) => g.symbol).join('|');
  return c.name === 'Cross 1' && !c.notes && c.parents?.F?.text === DEMO_F && c.parents?.M?.text === DEMO_M
    && syms === 'myGene[KO]|UAS-myGene' && !Object.keys(p.styles || {}).length && !Object.keys(p.flags || {}).length;
}

export function validProject(p) {
  return !!p && Array.isArray(p.crosses) && Array.isArray(p.library);
}
