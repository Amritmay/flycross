// FlyCross UI controller.
import { store, newProject, newCross, uid, encodeProject, decodeProject, validProject, isUntouchedDemo } from './store.js';
import { parseParent, serializeInd, homologText, splitTop } from './parser.js';
import { cross } from './engine.js';
import { phenotype } from './phenotype.js';
import { setContext } from './elements.js';
import { setRenderContext, renderGenotype, renderChips, renderElement, esc, plainGenotype } from './render.js';
import { EXAMPLES, QUICK_INSERT } from './knowledge.js';
import { lookupStock, loadMeta, loadGeneMap, bdscUrl, flybaseUrl } from './bdsc.js';
import { MOBILE, initMobile, closeSheet, setNavCount, setCrossTitle } from './mobile.js';
import { treeOwner, linkOf, compareNo, numberNew, relocate, ensureNumbers, crossLabel } from './numbering.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SEX = { F: '♀', M: '♂' };

let P = loadInitial();
let lastFocus = null; // { s: 'F'|'M', el: HTMLInputElement|HTMLTextAreaElement }
const pcache = new Map();
const ccache = new Map();

// ---------------- state ----------------

function normalize(p) {
  p.ui = { sex: 'all', showLethal: false, group: false, n: '', notation: 'inline', raw: false, ...(p.ui || {}) };
  p.styles = p.styles || {};
  p.flags = p.flags || {};
  p.stocks = p.stocks || [];
  p.library = p.library || [];
  delete p.nextCrossNo; // numbering is derived from the crosses that still exist
  ensureNumbers(p.crosses); // hierarchical numbers (1, 1.1, 2 …); converts older projects
  if (!p.crosses.some((c) => c.id === p.activeId)) p.activeId = p.crosses.length ? p.crosses[0].id : null;
  return p;
}

function loadInitial() {
  let stored = store.load();
  if (isUntouchedDemo(stored)) stored = null;
  const m = location.hash.match(/^#p=(.+)$/);
  if (m) {
    try {
      const shared = decodeProject(m[1]);
      history.replaceState(null, '', location.pathname + location.search);
      if (validProject(shared) && (!validProject(stored) ||
          confirm('Open the project from this shared link?\nYour current local project will be replaced (export it first to keep it).'))) {
        return normalize(shared);
      }
    } catch (e) { console.warn('Bad share link', e); }
  }
  return validProject(stored) ? normalize(stored) : normalize(newProject());
}

const save = () => store.save(P);

const active = () => P.crosses.find((c) => c.id === P.activeId);
const crossById = (id) => P.crosses.find((c) => c.id === id);

function syncCtx() {
  setContext(P.library, P.flags);
  setRenderContext({ styles: P.styles, library: P.library, raw: P.ui.raw, notation: P.ui.notation });
  pcache.clear();
  ccache.clear();
}

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const pct = (f) => `${(f.value * 100).toFixed(f.value < 0.1 ? 2 : 1)}%`;

// ---------------- computation ----------------

function computeParent(par, sex) {
  if (!par || !par.text.trim()) return { empty: true, errors: [], warnings: [], fields: [], sexOpts: [] };
  const k = JSON.stringify([sex, par.text, par.overrides, par.sexChoice]);
  if (!pcache.has(k)) pcache.set(k, parseParent(par.text, { sex, overrides: par.overrides || [], sexChoice: par.sexChoice || 0 }));
  return pcache.get(k);
}

function computeCross(c) {
  const f = computeParent(c.parents.F, 'F');
  const m = computeParent(c.parents.M, 'M');
  if (!f.ind || !m.ind) return { f, m, res: null };
  const k = JSON.stringify([c.parents.F.text, c.parents.F.overrides, c.parents.F.sexChoice,
    c.parents.M.text, c.parents.M.overrides, c.parents.M.sexChoice]);
  if (!ccache.has(k)) ccache.set(k, cross(f.ind, m.ind));
  return { f, m, res: ccache.get(k) };
}

function parentCrossIds(c) {
  return ['F', 'M'].map((s) => c.parents[s].source)
    .filter((s) => s && s.type === 'progeny' && crossById(s.crossId)).map((s) => s.crossId);
}

function gen(c, seen = new Set()) {
  if (seen.has(c.id)) return 1;
  seen.add(c.id);
  const ps = parentCrossIds(c);
  return ps.length ? 1 + Math.max(...ps.map((id) => gen(crossById(id), seen))) : 1;
}

function numberedClasses(res) {
  let n = 0;
  return res.classes.map((c) => ({ ...c, num: c.status === 'lethal' ? null : ++n }));
}

// ---------------- sidebar ----------------

// The tree follows the female parent's line; a cross whose male came from another cross
// also appears there as a link (↪). See numbering.js for the rules.
function renderTree() {
  const byId = new Map(P.crosses.map((c) => [c.id, c]));
  const owner = new Map(P.crosses.map((c) => [c.id, treeOwner(c, byId)]));
  const byNo = (a, b) => compareNo(a.no, b.no);
  const roots = P.crosses.filter((c) => !owner.get(c.id)).sort(byNo);
  const kids = (id) => P.crosses.filter((c) => owner.get(c.id) === id).sort(byNo);
  const links = (id) => P.crosses.filter((c) => linkOf(c, byId) === id).sort(byNo);
  const short = (t) => esc(trunc(t.trim() || '—', 34));
  const orphan = (c) => !owner.get(c.id) && String(c.no).includes('.');
  const linkNode = (c, hereId) => {
    const sx = c.parents.M.source?.crossId === hereId ? '♂' : '♀';
    return `
    <li><div class="tree-node tree-link ${c.id === P.activeId ? 'active' : ''}" data-id="${c.id}" tabindex="0"
      title="${esc(crossLabel(c))} sits under its female parent's cross; its ${sx} parent came from this cross.">
      <span class="tn-no">↪ Cross ${esc(c.no)}</span> <span class="muted">${sx} parent from here</span>
    </div></li>`;
  };
  const node = (c) => {
    const sub = [...kids(c.id).map(node), ...links(c.id).map((l) => linkNode(l, c.id))];
    return `
    <li>
      <div class="tree-node ${c.id === P.activeId ? 'active' : ''}" data-id="${c.id}" tabindex="0">
        <div class="tn-top"><span class="tn-name"><span class="tn-no">Cross ${esc(c.no)}</span>${c.name ? ` <span class="tn-label">${esc(c.name)}</span>` : ''}</span><span class="badge">F${gen(c)}</span>
          <button class="icon-btn" data-del="${c.id}" title="Delete this cross" aria-label="Delete cross">×</button></div>
        ${orphan(c) ? `<div class="tn-orphan">from deleted Cross ${esc(c.no.slice(0, c.no.lastIndexOf('.')))}</div>` : ''}
        <div class="tn-sub"><span class="f">♀</span> ${short(c.parents.F.text)}<br><span class="m">♂</span> ${short(c.parents.M.text)}</div>
      </div>
      ${sub.length ? `<ul>${sub.join('')}</ul>` : ''}
    </li>`;
  };
  $('#crossTree').innerHTML = P.crosses.length
    ? `<ul class="tree">${roots.map(node).join('')}</ul>`
    : '<p class="muted">No crosses. Click <b>+ New cross</b> to start.</p>';
  const ac = active();
  setCrossTitle(ac ? `Cross ${ac.no} · F${gen(ac)}` : 'No cross');
}

function renderLibrary() {
  $('#library').innerHTML = P.library.length ? P.library.map((g) => `
    <div class="lib-item">
      <button class="lib-ins" data-ins="${esc(g.symbol)}" title="Insert into the selected chromosome slot">${renderElement(g.symbol)}</button>
      <span class="lib-meta">chr ${esc(g.chr)}${g.inheritance !== 'none' ? ` · ${g.inheritance}` : ''}${g.lethal ? ' · lethal' : ''}${g.role ? ` · ${esc(g.role)}` : ''}</span>
      <button class="icon-btn" data-edit-gene="${g.id}" title="Edit">✎</button>
      <button class="icon-btn" data-del-gene="${g.id}" title="Delete">×</button>
    </div>`).join('') : '<p class="muted">No genes yet. Add a placeholder for your gene of interest.</p>';
}

function renderQuick() {
  $('#quick').innerHTML = QUICK_INSERT.map((q) => `<button class="quick" data-ins="${esc(q)}">${esc(q)}</button>`).join('');
}

function renderStocks() {
  $('#stocks').innerHTML = P.stocks.length ? P.stocks.map((s) => `
    <div class="stock-item">
      <div class="stock-name">${esc(s.name)}</div>
      <div class="stock-gt" title="${esc(s.text)}">${esc(trunc(s.text, 60))}</div>
      <div class="stock-actions">
        <button class="btn tiny" data-stock-use="F" data-id="${s.id}">use ♀</button>
        <button class="btn tiny" data-stock-use="M" data-id="${s.id}">use ♂</button>
        <button class="icon-btn" data-del-stock="${s.id}" title="Delete">×</button>
      </div>
    </div>`).join('') : '<p class="muted">Save parents or progeny here to reuse them.</p>';
}

function renderSidebar() { renderTree(); renderLibrary(); renderQuick(); renderStocks(); }
const scheduleTree = debounce(renderTree, 400);

// ---------------- main ----------------

function renderMain() {
  const c = active();
  if (!c) {
    $('#main').innerHTML = `
      <section class="card empty-state">
        <h2>No crosses yet</h2>
        <p class="muted">Start a new cross to enter a female and a male genotype.</p>
        <button class="btn primary" id="btnEmptyNew">+ New cross</button>
      </section>`;
    $('#btnEmptyNew').addEventListener('click', addCross);
    return;
  }
  $('#main').innerHTML = `
    <section class="cross-head card">
      <div class="ch-row">
        <span class="cross-no" title="Cross number: follows the female parent's line">Cross ${esc(c.no)}</span>
        <input class="cross-name" value="${esc(c.name || '')}" placeholder="add a name (optional)" aria-label="Cross name">
        <span class="badge big" title="Generation of the progeny of this cross">progeny: F${gen(c)}</span>
      </div>
      <div class="lineage-slot">${lineageHtml(c)}</div>
      <textarea class="cross-notes" rows="1" placeholder="Notes: temperature, date, vial…">${esc(c.notes || '')}</textarea>
    </section>
    <section class="parents">
      <div class="parent-card female card" id="card-F"></div>
      <div class="cross-x" aria-hidden="true">×</div>
      <div class="parent-card male card" id="card-M"></div>
    </section>
    <section class="card" id="progeny"></section>`;
  $('.cross-name').addEventListener('input', (e) => { c.name = e.target.value.trim() ? e.target.value : ''; save(); scheduleTree(); });
  $('.cross-notes').addEventListener('input', (e) => { c.notes = e.target.value; save(); });
  renderParent('F');
  renderParent('M');
  renderProgeny();
}

function lineageHtml(c) {
  const parts = ['F', 'M'].map((s) => [s, c.parents[s].source]).filter(([, src]) => src && src.type === 'progeny');
  if (!parts.length) return '';
  return `<div class="lineage">Parents come from: ${parts.map(([s, src]) => {
    const pc = crossById(src.crossId);
    return `${SEX[s]} ${pc ? `<a href="#" data-goto="${pc.id}">${esc(crossLabel(pc))}</a> F${gen(pc)}` : '<i>deleted cross</i>'}`;
  }).join(', ')}</div>`;
}

function loadOptions(s) {
  let o = '<option value="">Load…</option>';
  for (const c of P.crosses) {
    if (c.id === P.activeId) continue;
    const { res } = computeCross(c);
    if (!res) continue;
    const opts = numberedClasses(res).filter((k) => k.sex === s && k.status === 'viable');
    if (!opts.length) continue;
    o += `<optgroup label="${esc(crossLabel(c))} — F${gen(c)} progeny">${opts.map((k) =>
      `<option value="prog|${c.id}|${encodeURIComponent(k.key)}">#${k.num} ${esc(trunc(plainGenotype(k.ind), 70))} (${pct(k.pv)})</option>`).join('')}</optgroup>`;
  }
  if (P.stocks.length) o += `<optgroup label="Saved stocks">${P.stocks.map((st) => `<option value="stock|${st.id}">${esc(st.name)}</option>`).join('')}</optgroup>`;
  o += `<optgroup label="Example BDSC stocks">${EXAMPLES.map((ex, i) => `<option value="ex|${i}">${esc(ex.stock)}: ${esc(trunc(ex.text, 60))}</option>`).join('')}</optgroup>`;
  o += '<option value="clear">— Clear —</option>';
  return o;
}

function setParent(s, par, crossObj = active()) {
  crossObj.parents[s] = { overrides: [], sexChoice: 0, ...par };
  const moved = relocate(P.crosses, crossObj);
  save();
  const slot = $('.lineage-slot');
  if (slot && crossObj === active()) slot.innerHTML = lineageHtml(crossObj);
  if (moved) {
    const head = $('.cross-no');
    if (head && crossObj === active()) head.textContent = `Cross ${crossObj.no}`;
    const up = crossObj.owner && crossById(crossObj.owner);
    toast(up ? `Renumbered Cross ${moved.from} → Cross ${moved.to}: it now follows the line of Cross ${up.no}.`
      : `Renumbered Cross ${moved.from} → Cross ${moved.to}: neither parent comes from another cross now.`, 4500);
  }
}

function handleLoad(s, v) {
  if (!v) return;
  const [type, a, b] = v.split('|');
  if (type === 'clear') setParent(s, { text: '', source: { type: 'typed' } });
  if (type === 'ex') { const ex = EXAMPLES[+a]; setParent(s, { text: ex.text, source: { type: 'example', label: `BDSC ${ex.stock}` } }); }
  if (type === 'stock') {
    const st = P.stocks.find((x) => x.id === a);
    if (st) setParent(s, { text: st.text, overrides: st.overrides || [], source: { type: 'stock', label: `saved stock “${st.name}”` } });
  }
  if (type === 'prog') {
    const c = crossById(a);
    const { res } = computeCross(c);
    const key = decodeURIComponent(b);
    const k = numberedClasses(res).find((x) => x.key === key);
    if (k) setParent(s, { text: serializeInd(k.ind), source: { type: 'progeny', crossId: c.id, key, label: `class #${k.num}` } });
  }
  renderParent(s);
  renderProgeny();
  renderTree();
}

function renderParent(s) {
  const c = active();
  const par = c.parents[s];
  const card = $('#card-' + s);
  const src = par.source || { type: 'typed' };
  let srcLine = 'typed genotype';
  if (src.type === 'progeny') {
    const pc = crossById(src.crossId);
    srcLine = `from ${pc ? `<a href="#" data-goto="${pc.id}">${esc(crossLabel(pc))}</a>` : '<i>deleted cross</i>'} progeny ${esc(src.label || '')}`;
  } else if (src.type === 'bdsc') {
    srcLine = `BDSC ${esc(src.stock)}${src.strain ? ` · ${esc(src.strain)}` : ''}
      · <a href="${bdscUrl(src.stock)}" target="_blank" rel="noopener">BDSC page</a>
      · <a href="${flybaseUrl(src.stock)}" target="_blank" rel="noopener">FlyBase</a>`;
  } else if (src.label) srcLine = esc(src.label);
  if (par.edited && src.type !== 'typed') srcLine += ' <span class="muted">(edited)</span>';

  card.innerHTML = `
    <div class="card-head">
      <span class="sex-badge">${SEX[s]}</span>
      <div class="ch-title"><h3>${s === 'F' ? 'Female parent' : 'Male parent'}</h3><div class="src">${srcLine}</div></div>
      <select class="load-sel" aria-label="Load a genotype">${loadOptions(s)}</select>
    </div>
    <form class="bdsc-row" autocomplete="off">
      <label for="bdsc-${s}">BDSC stock #</label>
      <input id="bdsc-${s}" class="bdsc-num" inputmode="numeric" placeholder="e.g. 4414" value="${src.type === 'bdsc' && !par.edited ? esc(src.stock) : ''}">
      <button class="btn small" type="submit">Look up</button>
      <span class="bdsc-status" role="status"></span>
    </form>
    <label class="lbl" for="gt-${s}">Genotype (BDSC / FlyBase notation)</label>
    <textarea id="gt-${s}" class="gt-input" rows="2" spellcheck="false" autocomplete="off"
      placeholder="${s === 'F' ? 'e.g. w[1118]; Sco/CyO; TM3, Sb[1]/TM6B, Tb[1]' : 'e.g. y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]'}">${esc(par.text)}</textarea>
    <div class="derived"></div>`;

  const ta = $('.gt-input', card);
  ta.addEventListener('focus', () => { lastFocus = { s, el: ta }; });
  ta.addEventListener('input', () => {
    const nOld = splitTop(par.text, [';']).length;
    par.text = ta.value;
    if (splitTop(par.text, [';']).length !== nOld) par.overrides = [];
    par.sexChoice = 0;
    if (src.type !== 'typed') par.edited = true;
    save();
    renderDerived(s);
    renderProgenyDebounced();
    scheduleTree();
  });
  $('.load-sel', card).addEventListener('change', (e) => handleLoad(s, e.target.value));
  $('.bdsc-row', card).addEventListener('submit', (e) => { e.preventDefault(); bdscLookup(s, $('.bdsc-num', card).value); });
  renderDerived(s);
}

async function bdscLookup(s, value) {
  const card = $('#card-' + s);
  const status = $('.bdsc-status', card);
  const v = String(value || '').trim();
  if (!/^\D{0,5}\d+$/.test(v)) { status.textContent = 'Enter a stock number, e.g. 4414.'; return; }
  status.textContent = 'Looking up…';
  let rec;
  try {
    rec = await lookupStock(v);
  } catch (e) {
    status.innerHTML = `Could not load the stock list (${esc(e.message)}). <a href="${bdscUrl(v.replace(/\D/g, ''))}" target="_blank" rel="noopener">Search BDSC</a>`;
    return;
  }
  if (!rec) {
    const meta = await loadMeta();
    const n = v.replace(/\D/g, '');
    status.innerHTML = `Stock ${esc(n)} is not in the bundled list${meta ? ` (snapshot ${esc(meta.snapshot)})` : ''}.
      <a href="${bdscUrl(n)}" target="_blank" rel="noopener">Search BDSC</a>`;
    return;
  }
  setParent(s, {
    text: rec.text, overrides: rec.overrides,
    source: { type: 'bdsc', stock: rec.stock, strain: rec.strain || '', ch: rec.ch },
  });
  renderParent(s);
  renderProgeny();
  renderTree();
  const st = $(`#card-${s} .bdsc-status`);
  if (st) {
    st.textContent = rec.strain ? `Wild-type strain “${rec.strain}” (+).`
      : rec.overrides.length ? `Chromosomes from BDSC: ${rec.ch}.` : `BDSC chromosomes (${rec.ch}) did not match the fields; guessed instead.`;
  }
}

function renderDerived(s) {
  const c = active();
  const par = c.parents[s];
  const d = $(`#card-${s} .derived`);
  const r = computeParent(par, s);
  if (r.empty) {
    d.innerHTML = '<p class="muted">Type or paste a genotype, or use <b>Load…</b> to pick an example stock, a saved stock, or a progeny from another cross.</p>';
    return;
  }
  let html = '';
  if (r.fields.length) {
    const opts = ['', 'X', 'Y', '2', '3', '4'];
    html += `<div class="fields"><span class="lbl">Chromosome of each “;” field</span>${r.fields.map((f, i) => `
      <span class="field ${f.uncertain ? 'uncertain' : ''} ${f.conflict ? 'conflict' : ''}">
        <code title="${esc(f.text)}">${esc(trunc(f.text, 36))}</code>
        <select data-fi="${i}" aria-label="Chromosome for field ${i + 1}">${opts.map((o) =>
          `<option value="${o}" ${(f.override || '') === o ? 'selected' : ''}>${o ? `chr ${o}` : `auto: ${f.slot || '?'}`}</option>`).join('')}</select>
        ${f.uncertain ? '<span class="warn-ico" title="Not sure which chromosome this field is. Please choose.">?</span>' : ''}
      </span>`).join('')}</div>`;
  }
  if (r.sexOpts.length > 1) {
    html += `<label class="sexsel">${s === 'F' ? 'Female' : 'Male'} sex chromosomes
      <select class="sex-choice">${r.sexOpts.map((o, i) => `<option value="${i}" ${i === (par.sexChoice || 0) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  }
  for (const e of r.errors) html += `<div class="msg error">${esc(e)}</div>`;
  for (const w of r.warnings) html += `<div class="msg warning">${esc(w)}</div>`;
  if (r.fields.some((f) => f.uncertain)) html += '<div class="msg warning">Some fields could not be placed on a chromosome with certainty (marked <b>?</b>). Please confirm them.</div>';

  if (r.ind) {
    const ind = r.ind;
    const row = (chr, label) => {
      const [a, b] = ind[chr];
      const cell = (h, side) => h.half
        ? `<input value="${esc(h.els[0].raw)} (chr 3 half)" disabled data-half="1">`
        : `<input value="${esc(homologText(h))}" data-side="${side}" spellcheck="false" autocomplete="off">`;
      return `<tr data-chr="${chr}"><th>${label}</th><td>${cell(a, 0)}</td><td class="sl">/</td><td>${cell(b, 1)}</td></tr>`;
    };
    html += `
      <details class="editor" ${P.ui.editorOpen !== false ? 'open' : ''}>
        <summary>Chromosome editor <span class="muted">(${MOBILE ? 'tap a slot, then a gene under <b>Genes</b>' : 'click a slot, then a gene in the sidebar'} to insert it)</span></summary>
        <table class="chr-editor">
          ${row('X', s === 'M' ? 'X / Y' : 'X')}
          ${row('2', '2')}${row('3', '3')}${row('4', '4')}
        </table>
      </details>
      <div class="parent-render">${renderGenotype(ind)}</div>
      <div class="chips">${renderChips(phenotype(ind).chips)}</div>
      <div class="card-actions">
        <button class="btn small" data-act="save-stock">☆ Save as stock</button>
        <button class="btn small ghost" data-act="copy">Copy genotype</button>
      </div>`;
  }
  d.innerHTML = html;

  $$('select[data-fi]', d).forEach((sel) => sel.addEventListener('change', () => {
    const ov = r.fields.map((_, i) => par.overrides[i] || '');
    ov[+sel.dataset.fi] = sel.value;
    par.overrides = ov.map((x) => x || null);
    par.sexChoice = 0;
    save();
    renderDerived(s);
    renderProgeny();
  }));
  const sc = $('.sex-choice', d);
  if (sc) sc.addEventListener('change', () => { par.sexChoice = +sc.value; save(); renderDerived(s); renderProgeny(); });
  const det = $('details.editor', d);
  if (det) det.addEventListener('toggle', () => { P.ui.editorOpen = det.open; save(); });
  $$('.chr-editor input[data-side]', d).forEach((inp) => {
    inp.addEventListener('focus', () => { lastFocus = { s, el: inp }; });
    inp.addEventListener('change', () => rebuildFromEditor(s));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
  });
  const ss = $('[data-act="save-stock"]', d);
  if (ss) ss.addEventListener('click', () => saveStock(par.text, par.overrides, `${SEX[s]} of ${crossLabel(c)}`));
  const cp = $('[data-act="copy"]', d);
  if (cp) cp.addEventListener('click', () => copyText(par.text));
}

function rebuildFromEditor(s) {
  const par = active().parents[s];
  const vals = {};
  for (const tr of $$(`#card-${s} .chr-editor tr[data-chr]`)) {
    const ins = $$('input', tr);
    vals[tr.dataset.chr] = ins.map((i) => (i.dataset.half ? null : (i.value.trim() || '+')));
  }
  const pair = ([a, b]) => (a === b ? a : `${a}/${b}`);
  const [xa, xb] = vals.X;
  const fx = s === 'M' ? `${xa}/${xb === '+' ? 'Y' : xb}` : pair(vals.X);
  const f3 = vals['3'][0] === null ? vals['3'][1] : pair(vals['3']);
  par.text = [fx, pair(vals['2']), f3, pair(vals['4'])].join('; ');
  par.overrides = [];
  par.sexChoice = 0;
  if ((par.source || {}).type !== 'typed') par.edited = true;
  save();
  const focusedSide = lastFocus && lastFocus.s === s && lastFocus.el.dataset ? [lastFocus.el.closest('tr')?.dataset.chr, lastFocus.el.dataset.side] : null;
  renderParent(s);
  renderProgeny();
  renderTree();
  if (focusedSide && focusedSide[0]) {
    const el = $(`#card-${s} .chr-editor tr[data-chr="${focusedSide[0]}"] input[data-side="${focusedSide[1]}"]`);
    if (el) lastFocus = { s, el };
  }
}

function insertToken(tok) {
  if (!lastFocus || !document.contains(lastFocus.el)) {
    toast(MOBILE ? 'First tap a chromosome slot (or the genotype box) of a parent, then tap the gene here.'
      : 'First click a chromosome slot (or the genotype box) of a parent, then click the gene.');
    return;
  }
  const el = lastFocus.el;
  if (el.classList.contains('gt-input')) {
    const st = el.selectionStart ?? el.value.length, en = el.selectionEnd ?? el.value.length;
    const pre = el.value.slice(0, st), post = el.value.slice(en);
    const pad = pre && !/[\s;/]$/.test(pre) ? ' ' : '';
    el.value = pre + pad + tok + post;
    el.dispatchEvent(new Event('input'));
    if (MOBILE) { toast(`Inserted ${tok} into the ${lastFocus.s === 'F' ? 'female' : 'male'} genotype.`); return; }
    el.focus();
    el.selectionStart = el.selectionEnd = (pre + pad + tok).length;
    return;
  }
  const v = el.value.trim();
  el.value = !v || v === '+' ? tok : `${v} ${tok}`;
  const g = P.library.find((x) => x.symbol === tok);
  const chr = el.closest('tr')?.dataset.chr;
  if (g && chr && g.chr !== chr) toast(`Note: ${tok} is defined on chromosome ${g.chr}, but you put it on ${chr}.`);
  else if (MOBILE) toast(`Inserted ${tok} on chromosome ${chr || '?'} of the ${lastFocus.s === 'F' ? 'female' : 'male'}.`);
  rebuildFromEditor(lastFocus.s);
}

// ---------------- progeny ----------------

const renderProgenyDebounced = debounce(() => renderProgeny(), 150);

function renderProgeny() {
  const c = active();
  const box = $('#progeny');
  if (!box) return;
  const { f, m, res } = computeCross(c);
  const ui = P.ui;
  const ctlOpen = MOBILE ? `<details class="m-controls" ${renderProgeny.ctlOpen ? 'open' : ''}><summary>View options</summary>` : '';
  const controls = `
    <div class="prog-head">
      <h2>Progeny <span class="muted">(F${gen(c)})</span></h2>${ctlOpen}
      <div class="controls">
        <label>Sex <select data-ui="sex">
          <option value="all" ${ui.sex === 'all' ? 'selected' : ''}>all</option>
          <option value="F" ${ui.sex === 'F' ? 'selected' : ''}>♀ only</option>
          <option value="M" ${ui.sex === 'M' ? 'selected' : ''}>♂ only</option></select></label>
        <label class="check"><input type="checkbox" data-ui="group" ${ui.group ? 'checked' : ''}> group by phenotype</label>
        <label class="check"><input type="checkbox" data-ui="showLethal" ${ui.showLethal ? 'checked' : ''}> show lethal</label>
        <label>Notation <select data-ui="notation">
          <option value="inline" ${ui.notation === 'inline' ? 'selected' : ''}>inline</option>
          <option value="stacked" ${ui.notation === 'stacked' ? 'selected' : ''}>stacked</option></select></label>
        <label class="check" title="Show [brackets] instead of superscripts"><input type="checkbox" data-ui="raw" ${ui.raw ? 'checked' : ''}> raw text</label>
        <label title="Expected flies out of N scored progeny">Expected of N <input type="number" min="0" step="10" data-ui="n" value="${esc(ui.n)}" placeholder="e.g. 200"></label>
      </div>${MOBILE ? '</details>' : ''}
    </div>`;
  if (!res) {
    const why = [f.empty ? 'female' : null, m.empty ? 'male' : null].filter(Boolean);
    setNavCount(0);
    box.innerHTML = controls + `<p class="muted big-empty">${why.length ? `Enter the ${why.join(' and ')} genotype to see the progeny.` : 'Fix the parent genotype errors above to see the progeny.'}</p>`;
    bindControls(box);
    return;
  }
  const hide4 = [f.ind, m.ind].every((p) => p['4'].every((h) => !h.half && !h.els.length));
  const all = numberedClasses(res);
  const lethalFrac = res.classes.filter((k) => k.status === 'lethal').reduce((s, k) => s + k.p.value, 0);
  const lethalWhy = [...new Set(res.classes.filter((k) => k.status === 'lethal').flatMap((k) => k.reasons))];
  const viable = all.filter((k) => k.status !== 'lethal');
  const nPheno = new Set(viable.map((k) => k.sex + k.pheno.key)).size;
  let rows = all.filter((k) => (ui.sex === 'all' || k.sex === ui.sex) && (ui.showLethal || k.status !== 'lethal'));
  const N = parseFloat(ui.n);
  const showN = N > 0;

  const rowHtml = (k) => {
    const freq = k.status === 'lethal'
      ? `<span class="dead" title="fraction of all zygotes">† ${k.p.toString()}</span>`
      : `<b>${k.pv.toString()}</b> <span class="muted">${pct(k.pv)}</span>`;
    const exp = showN ? `<td class="num exp">${k.pv ? Math.round(N * k.pv.value) : 0}</td>` : '';
    const note = k.status === 'lethal' ? `<div class="why">dies: ${esc(k.reasons.join('; '))}</div>`
      : k.status === 'sterile' ? `<div class="why">${esc(k.sterile.join('; '))}</div>` : '';
    const copyBtn = `<button class="btn tiny ghost" data-copykey="${encodeURIComponent(k.key)}" title="Copy this genotype as text (BDSC notation)">⧉ Copy</button>`;
    const actions = k.status === 'lethal' ? copyBtn : `
      ${k.status === 'viable' ? `<button class="btn tiny use" data-use="${k.sex}" data-key="${encodeURIComponent(k.key)}" title="Start a new cross with this fly as the ${k.sex === 'F' ? 'female' : 'male'} parent">→ ${SEX[k.sex]} next cross</button>` : ''}
      ${copyBtn}
      <button class="btn tiny ghost" data-savekey="${encodeURIComponent(k.key)}" title="Save to sidebar stocks">☆</button>`;
    return `<tr class="st-${k.status} sex-${k.sex}">
      <td class="num">${k.num ?? ''}</td>
      <td class="sex">${SEX[k.sex] || '?'}</td>
      <td class="geno">${renderGenotype(k.ind, { hide4 })}${note}</td>
      <td class="pheno">${renderChips(k.pheno.chips)}</td>
      <td class="freq">${freq}</td>${exp}
      <td class="act">${actions}</td></tr>`;
  };

  let body = '';
  if (ui.group) {
    const groups = new Map();
    for (const k of rows) {
      const g = k.status === 'lethal' ? '†' : k.sex + '|' + k.pheno.key;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(k);
    }
    for (const [g, ks] of groups) {
      const tot = ks.filter((k) => k.pv).reduce((s, k) => s + k.pv.value, 0);
      const head = g === '†' ? '<b>Lethal classes</b>'
        : `${SEX[ks[0].sex]} ${renderChips(ks[0].pheno.chips) || '<span class="muted">wild-type looking</span>'}`;
      body += `<tr class="grp"><td colspan="${showN ? 7 : 6}">${head}
        ${g !== '†' ? `<span class="grp-sum">${(tot * 100).toFixed(1)}% · ${ks.length} genotype${ks.length > 1 ? 's' : ''}${ks.length > 1 ? ' that look alike' : ''}</span>` : ''}</td></tr>`;
      body += ks.map(rowHtml).join('');
    }
  } else body = rows.map(rowHtml).join('');

  box.innerHTML = controls + `
    <div class="summary">
      <span><b>${viable.length}</b> surviving genotype classes (${viable.filter((k) => k.sex === 'F').length} ♀, ${viable.filter((k) => k.sex === 'M').length} ♂)</span>
      <span><b>${nPheno}</b> distinguishable phenotype classes</span>
      ${lethalFrac > 0 ? `<span class="dead-sum" title="${esc(lethalWhy.join('; '))}"><b>${(lethalFrac * 100).toFixed(1)}%</b> of zygotes die (${esc(trunc(lethalWhy.join('; '), 90))})</span>` : '<span>no lethal classes</span>'}
    </div>
    <div class="table-wrap">
    <table class="progeny-table">
      <thead><tr><th>#</th><th>Sex</th><th>Genotype</th><th>Phenotype (what you score)</th><th>Frequency</th>${showN ? '<th>Expected</th>' : ''}<th></th></tr></thead>
      <tbody>${body || `<tr><td colspan="7" class="muted">No classes match the filter.</td></tr>`}</tbody>
    </table></div>
    <p class="footnote">Frequencies are among surviving progeny. Virgin females must be collected for the next cross.</p>`;
  bindControls(box);
  setNavCount(viable.length);

  $$('[data-use]', box).forEach((b) => b.addEventListener('click', () => useAsParent(c, decodeURIComponent(b.dataset.key), b.dataset.use)));
  $$('[data-copykey]', box).forEach((b) => b.addEventListener('click', () => {
    const k = all.find((x) => x.key === decodeURIComponent(b.dataset.copykey));
    if (k) copyText(serializeInd(k.ind), `Copied genotype #${k.num ?? '(lethal)'} ${SEX[k.sex] || ''}`);
  }));
  $$('[data-savekey]', box).forEach((b) => b.addEventListener('click', () => {
    const k = all.find((x) => x.key === decodeURIComponent(b.dataset.savekey));
    saveStock(serializeInd(k.ind), [], `${crossLabel(c)} #${k.num} ${SEX[k.sex]}`);
  }));
}

function bindControls(box) {
  const det = $('details.m-controls', box);
  if (det) det.addEventListener('toggle', () => { renderProgeny.ctlOpen = det.open; });
  $$('[data-ui]', box).forEach((el) => el.addEventListener(el.type === 'number' ? 'input' : 'change', () => {
    const k = el.dataset.ui;
    P.ui[k] = el.type === 'checkbox' ? el.checked : el.value;
    save();
    if (k === 'raw' || k === 'notation') { syncCtx(); renderMain(); renderLibrary(); return; }
    if (k === 'n') {
      clearTimeout(bindControls._t);
      bindControls._t = setTimeout(() => { renderProgeny(); const inp = $('[data-ui="n"]'); if (inp) { inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; } }, 350);
      return;
    }
    renderProgeny();
  }));
}

function useAsParent(fromCross, key, sex) {
  const { res } = computeCross(fromCross);
  const k = numberedClasses(res).find((x) => x.key === key);
  if (!k) return;
  const nc = newCross();
  nc.parents[sex] = { text: serializeInd(k.ind), overrides: [], sexChoice: 0, source: { type: 'progeny', crossId: fromCross.id, key, label: `class #${k.num}` } };
  numberNew(P.crosses, nc);
  P.crosses.push(nc);
  P.activeId = nc.id;
  save();
  renderTree();
  renderMain();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast(`New Cross ${nc.no}: ${crossLabel(fromCross)} #${k.num} as ${sex === 'F' ? 'female' : 'male'}. Now choose the other parent.`);
  if (!MOBILE) setTimeout(() => $(`#gt-${sex === 'F' ? 'M' : 'F'}`)?.focus(), 50);
}

function saveStock(text, overrides, defName) {
  if (!text.trim()) return;
  const name = prompt('Name for this stock:', defName);
  if (name === null) return;
  P.stocks.push({ id: uid(), name: name.trim() || defName, text, overrides: overrides || [] });
  save();
  renderStocks();
  $$('.load-sel').forEach((sel) => { const s = sel.closest('.parent-card').id.slice(-1); sel.innerHTML = loadOptions(s); });
  toast('Saved to stocks.');
}

async function copyText(t, msg = 'Copied.') {
  try {
    await navigator.clipboard.writeText(t);
    toast(`${msg}: ${trunc(t, 80)}`);
  } catch {
    // Clipboard API unavailable (e.g. insecure context): fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok) toast(`${msg}: ${trunc(t, 80)}`); else prompt('Copy this genotype:', t);
  }
}

// ---------------- style popover ----------------

function openStylePop(raw, anchor) {
  const pop = $('#stylePop');
  const lib = P.library.find((g) => g.symbol === raw);
  const st = (lib ? lib.style : P.styles[raw]) || {};
  const lethal = lib ? !!lib.lethal : !!(P.flags[raw] || {}).lethal;
  pop.innerHTML = `
    <div class="pop-head"><span class="pop-title">${renderElement(raw)}</span><button class="icon-btn" data-close aria-label="Close">×</button></div>
    <div class="pop-body">
      <label>Colour <input type="color" data-k="color" value="${st.color || '#1a1a1a'}"> <label class="check"><input type="checkbox" data-k="useColor" ${st.color ? 'checked' : ''}> use</label></label>
      <div class="row">
        <label class="check"><input type="checkbox" data-k="bold" ${st.bold ? 'checked' : ''}> <b>B</b></label>
        <label class="check"><input type="checkbox" data-k="italic" ${st.italic ? 'checked' : ''}> <i>I</i></label>
        <label class="check"><input type="checkbox" data-k="underline" ${st.underline ? 'checked' : ''}> <u>U</u></label>
        <label class="check"><input type="checkbox" data-k="useBg" ${st.bg ? 'checked' : ''}> highlight <input type="color" data-k="bg" value="${st.bg || '#fff3c4'}"></label>
      </div>
      <label class="check"><input type="checkbox" data-k="lethal" ${lethal ? 'checked' : ''}> treat as homozygous lethal</label>
      <p class="muted small">${lib ? 'This is one of your genes; the style is saved with it.' : 'Applies to every occurrence, in parents and progeny.'}</p>
      <button class="btn small ghost" data-reset>Reset style</button>
    </div>`;
  const r = anchor.getBoundingClientRect();
  pop.hidden = false;
  const w = pop.offsetWidth;
  pop.style.left = `${Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - w - 12)}px`;
  pop.style.top = `${window.scrollY + r.bottom + 6}px`;
  const apply = () => {
    const v = (k) => $(`[data-k="${k}"]`, pop);
    const ns = {};
    if (v('useColor').checked) ns.color = v('color').value;
    if (v('bold').checked) ns.bold = true;
    if (v('italic').checked) ns.italic = true;
    if (v('underline').checked) ns.underline = true;
    if (v('useBg').checked) ns.bg = v('bg').value;
    if (lib) { lib.style = ns; lib.lethal = v('lethal').checked; } else {
      if (Object.keys(ns).length) P.styles[raw] = ns; else delete P.styles[raw];
      if (v('lethal').checked) P.flags[raw] = { lethal: true }; else delete P.flags[raw];
    }
    save();
    syncCtx();
    renderMain();
    renderLibrary();
    $('.pop-title', pop).innerHTML = renderElement(raw);
  };
  $$('input', pop).forEach((i) => i.addEventListener(i.type === 'color' ? 'input' : 'change', () => {
    if (i.dataset.k === 'color') $('[data-k="useColor"]', pop).checked = true;
    if (i.dataset.k === 'bg') $('[data-k="useBg"]', pop).checked = true;
    apply();
  }));
  $('[data-close]', pop).addEventListener('click', () => { pop.hidden = true; });
  $('[data-reset]', pop).addEventListener('click', () => {
    if (lib) lib.style = {}; else delete P.styles[raw];
    save(); syncCtx(); renderMain(); renderLibrary(); pop.hidden = true;
  });
}

// ---------------- gene dialog ----------------

function openGeneDialog(g) {
  const dlg = $('#geneDialog');
  const f = $('#geneForm');
  $('#geneDialogTitle').textContent = g ? `Edit ${g.symbol}` : 'Add a gene of interest';
  const st = (g && g.style) || { color: '#c2185b', bold: true };
  f.symbol.value = g ? g.symbol : '';
  f.chr.value = g ? g.chr : '2';
  f.inheritance.value = g ? g.inheritance : 'recessive';
  f.phenotype.value = g ? g.phenotype || '' : '';
  f.role.value = g ? g.role || '' : '';
  f.lethal.checked = g ? !!g.lethal : false;
  f.miniWhite.checked = g ? !!g.miniWhite : false;
  f.color.value = st.color || '#1a1a1a';
  f.bold.checked = !!st.bold;
  f.italic.checked = !!st.italic;
  f.underline.checked = !!st.underline;
  f.useBg.checked = !!st.bg;
  f.bg.value = st.bg || '#fff3c4';
  const prev = () => {
    const s = [`color:${f.color.value}`];
    if (f.bold.checked) s.push('font-weight:700');
    if (f.italic.checked) s.push('font-style:italic');
    if (f.underline.checked) s.push('text-decoration:underline');
    if (f.useBg.checked) s.push(`background:${f.bg.value};padding:0 2px;border-radius:3px`);
    $('#genePreview').innerHTML = `<span style="${s.join(';')}">${esc(f.symbol.value || 'myGene[KO]')}</span>`;
  };
  f.oninput = prev;
  prev();
  dlg.onclose = () => {
    if (dlg.returnValue !== 'ok') return;
    const sym = f.symbol.value.trim();
    if (!sym || /[\s;/,]/.test(sym)) { toast('Symbol must not contain spaces, ; / or ,'); return; }
    if (P.library.some((x) => x.symbol === sym && (!g || x.id !== g.id))) { toast(`${sym} already exists.`); return; }
    const style = { color: f.color.value };
    if (f.bold.checked) style.bold = true;
    if (f.italic.checked) style.italic = true;
    if (f.underline.checked) style.underline = true;
    if (f.useBg.checked) style.bg = f.bg.value;
    const entry = {
      id: g ? g.id : uid(), symbol: sym, chr: f.chr.value, inheritance: f.inheritance.value,
      phenotype: f.phenotype.value.trim(), role: f.role.value, lethal: f.lethal.checked, miniWhite: f.miniWhite.checked, style,
    };
    if (g) {
      Object.assign(g, entry);
    } else P.library.push(entry);
    save();
    renderAll();
    toast(g ? 'Gene updated.' : `Added ${sym}. Type it in a genotype or click it to insert.`);
  };
  dlg.returnValue = '';
  dlg.showModal();
}

// ---------------- global wiring ----------------

function addCross() {
  const c = newCross();
  numberNew(P.crosses, c);
  P.crosses.push(c);
  P.activeId = c.id;
  save();
  renderTree();
  renderMain();
  closeSheet();
  if (MOBILE) window.scrollTo({ top: 0 });
  return c;
}

function renderAll() { syncCtx(); renderSidebar(); renderMain(); }

function wire() {
  $('#btnNewCross').addEventListener('click', addCross);
  $('#btnAddGene').addEventListener('click', () => openGeneDialog(null));
  $('#btnHelp').addEventListener('click', () => $('#helpDialog').showModal());
  $('#btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(P, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `flycross-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const p = JSON.parse(await file.text());
      if (!validProject(p)) throw new Error('not a FlyCross project');
      if (!confirm('Replace the current project with the imported one?')) return;
      P = normalize(p);
      save();
      renderAll();
      toast('Project imported.');
    } catch (err) { toast(`Import failed: ${err.message}`); }
  });
  $('#btnShare').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#p=${encodeProject(P)}`;
    try { await navigator.clipboard.writeText(url); toast('Share link copied to the clipboard.'); } catch { prompt('Copy this link:', url); }
  });

  // Sidebar delegation
  $('#sidebar').addEventListener('click', (e) => {
    const t = e.target.closest('[data-del],[data-id],[data-ins],[data-edit-gene],[data-del-gene],[data-stock-use],[data-del-stock]');
    if (!t) return;
    if (t.dataset.del) {
      e.stopPropagation();
      const c = crossById(t.dataset.del);
      if (!confirm(`Delete ${crossLabel(c)}? Crosses made from its progeny are kept, with their numbers.`)) return;
      P.crosses = P.crosses.filter((x) => x.id !== c.id);
      // Numbers are never reused while in use; an empty tree starts again from Cross 1.
      if (P.activeId === c.id) P.activeId = P.crosses.length ? P.crosses[0].id : null;
      save(); renderTree(); renderMain();
      return;
    }
    if (t.dataset.ins !== undefined) { insertToken(t.dataset.ins); return; }
    if (t.dataset.editGene) { openGeneDialog(P.library.find((g) => g.id === t.dataset.editGene)); return; }
    if (t.dataset.delGene) {
      const g = P.library.find((x) => x.id === t.dataset.delGene);
      if (!confirm(`Remove ${g.symbol} from your genes? Genotypes that use it will treat it as an ordinary allele.`)) return;
      P.library = P.library.filter((x) => x !== g);
      save(); renderAll();
      return;
    }
    if (t.dataset.stockUse) {
      const st = P.stocks.find((x) => x.id === t.dataset.id);
      if (!active()) addCross();
      setParent(t.dataset.stockUse, { text: st.text, overrides: st.overrides || [], source: { type: 'stock', label: `saved stock “${st.name}”` } });
      renderMain(); renderTree();
      closeSheet();
      toast(`Loaded ${st.name} as the ${t.dataset.stockUse === 'F' ? 'female' : 'male'} parent.`);
      return;
    }
    if (t.dataset.delStock) {
      P.stocks = P.stocks.filter((x) => x.id !== t.dataset.delStock);
      save(); renderStocks();
      return;
    }
    if (t.dataset.id) { P.activeId = t.dataset.id; save(); renderTree(); renderMain(); closeSheet(); if (MOBILE) window.scrollTo({ top: 0 }); }
  });
  // keep focus target when clicking sidebar buttons
  $('#sidebar').addEventListener('mousedown', (e) => { if (e.target.closest('[data-ins]')) e.preventDefault(); });

  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-goto]');
    if (go) {
      e.preventDefault();
      P.activeId = go.dataset.goto; save(); renderTree(); renderMain();
      return;
    }
    const el = e.target.closest('#main .gt-el');
    if (el) { openStylePop(el.dataset.raw, el); return; }
    if (!e.target.closest('#stylePop')) $('#stylePop').hidden = true;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#stylePop').hidden = true; });
}

wire();
initMobile();
renderAll();
// Stock-list extras (gene → chromosome table, snapshot date) load in the background.
loadMeta().then((m) => {
  if (m) $('#dataCredit').innerHTML = `Stock data: <a href="https://bdsc.indiana.edu/" target="_blank" rel="noopener">Bloomington Drosophila Stock Center</a> (NIH P40OD018537), snapshot ${esc(m.snapshot)}, ${m.stocks.toLocaleString()} stocks.`;
});
loadGeneMap().then((n) => { if (n) { syncCtx(); renderMain(); } });
