// Phone layout: bottom navigation bar and slide-up sheets.
// The layout is chosen once at load by the inline script in index.html, which adds the
// "mobile" class to <html> on phones. On computers and tablets nothing here runs.
export const MOBILE = document.documentElement.classList.contains('mobile');

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TITLES = { tree: 'Crosses', genes: 'Genes & markers', more: 'Stocks & project' };
let current = null;

function markNav() {
  const onProgeny = (() => {
    const p = $('#progeny');
    return !!p && p.getBoundingClientRect().top < window.innerHeight * 0.45;
  })();
  $$('#mNav [data-nav]').forEach((b) => {
    const n = b.dataset.nav;
    b.classList.toggle('on', current ? n === current : n === (onProgeny ? 'progeny' : 'parents'));
  });
}

export function openSheet(name) {
  if (!MOBILE) return;
  current = name;
  const sb = $('#sidebar');
  sb.dataset.sheet = name;
  sb.classList.add('open');
  sb.scrollTop = 0;
  $('#sheetTitle').textContent = TITLES[name] || '';
  $('#sheetBackdrop').hidden = false;
  document.documentElement.classList.add('sheet-open');
  markNav();
}

export function closeSheet() {
  if (!MOBILE || !current) return;
  current = null;
  $('#sidebar').classList.remove('open');
  $('#sheetBackdrop').hidden = true;
  document.documentElement.classList.remove('sheet-open');
  markNav();
}

export function setNavCount(n) {
  if (!MOBILE) return;
  const b = $('#navProgCount');
  b.hidden = !(n > 0);
  b.textContent = n > 99 ? '99+' : String(n || '');
}

export function setCrossTitle(text) {
  if (MOBILE) $('#mCrossName').textContent = text;
}

export function initMobile() {
  if (!MOBILE) return;
  const hint = $('#library')?.previousElementSibling;
  if (hint) hint.textContent = 'Tap a chromosome slot (or genotype box) of a parent first, then tap a gene to insert it.';
  $('#mNav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (!b) return;
    const n = b.dataset.nav;
    if (n === 'parents') { closeSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (n === 'progeny') {
      closeSheet();
      $('#progeny')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (current === n) closeSheet(); else openSheet(n);
  });
  $('#mCross').addEventListener('click', () => (current === 'tree' ? closeSheet() : openSheet('tree')));
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#sheetBackdrop').addEventListener('click', closeSheet);
  $$('[data-proxy]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.proxy;
    if (id !== 'btnImport') closeSheet();
    document.getElementById(id).click();
  }));
  $('#btnDesktopView').addEventListener('click', () => {
    try { localStorage.setItem('flycross.view', 'desktop'); } catch { /* private mode */ }
    location.replace(location.pathname + location.hash);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; markNav(); });
  }, { passive: true });
}
