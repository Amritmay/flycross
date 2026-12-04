// Project state: crosses (a tree via progeny-derived parents), gene library, styles, saved stocks.
const KEY = 'flycross.project.v1';

export const uid = () => Math.random().toString(36).slice(2, 10);

export function newParent(text = '') {
  return { text, overrides: [], sexChoice: 0, source: { type: 'typed' } };
}

export function newCross(n) {
  return { id: uid(), name: `Cross ${n}`, parents: { F: newParent(), M: newParent() }, notes: '', created: Date.now() };
}

export function newProject() {
  const c = newCross(1);
  c.parents.F.text = 'w[1118]; myGene[KO]/CyO; UAS-myGene';
  c.parents.M.text = 'y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]';
  c.parents.M.source = { type: 'example', label: 'BDSC 4414' };
  return {
    version: 1,
    crosses: [c],
    activeId: c.id,
    library: [
      { id: uid(), symbol: 'myGene[KO]', chr: '2', inheritance: 'recessive', lethal: true, role: '', phenotype: '',
        miniWhite: false, style: { color: '#c2185b', bold: true } },
      { id: uid(), symbol: 'UAS-myGene', chr: '3', inheritance: 'none', lethal: false, role: 'UAS', phenotype: '',
        miniWhite: true, style: { color: '#00897b', bold: true } },
    ],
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

export function validProject(p) {
  return !!p && Array.isArray(p.crosses) && Array.isArray(p.library);
}
