// Rendering genotypes as HTML with FlyBase-style superscripts and user styling.
import { info, hkey } from './elements.js';

let rctx = { styles: {}, library: [], raw: false, notation: 'inline' };
export function setRenderContext(c) { rctx = { ...rctx, ...c }; }

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function styleFor(raw) {
  const st = rctx.styles[raw] || (rctx.library.find((g) => g.symbol === raw) || {}).style;
  return st || null;
}

export function styleCss(st) {
  if (!st) return '';
  const p = [];
  if (st.color) p.push(`color:${st.color}`);
  if (st.bold) p.push('font-weight:700');
  if (st.italic === true) p.push('font-style:italic');
  if (st.italic === false) p.push('font-style:normal');
  if (st.underline) p.push('text-decoration:underline');
  if (st.bg) p.push(`background:${st.bg}`, 'border-radius:3px', 'padding:0 2px');
  return p.join(';');
}

function supify(raw) {
  if (rctx.raw) return esc(raw);
  let out = '', depth = 0;
  for (const ch of raw) {
    if (ch === '[') { out += '<sup>'; depth++; }
    else if (ch === ']' && depth) { out += '</sup>'; depth--; }
    else out += esc(ch);
  }
  while (depth--) out += '</sup>';
  return out;
}

export function renderElement(raw) {
  const inf = info(raw);
  const css = styleCss(styleFor(raw));
  return `<span class="gt-el k-${inf.kind}" data-raw="${esc(raw)}" title="${esc(describe(inf))}"${css ? ` style="${css}"` : ''}>${supify(raw)}</span>`;
}

export function describe(inf) {
  switch (inf.kind) {
    case 'balancer': return `${inf.bal.name}: ${inf.bal.note}${inf.implied.length ? ` (carries ${inf.implied.join(' ')})` : ''}`;
    case 'transgene': return `transgene ${inf.construct}${inf.ins ? ` inserted at ${inf.ins}` : ''}${inf.roles.length ? ` [${inf.roles.join(', ')}]` : ''}${inf.mw ? ' · mini-white' : ''}`;
    case 'aberration': return `chromosome aberration${inf.abType === 'Df' ? ' (deficiency — assumed homozygous lethal)' : ''}`;
    case 'custom': return `your gene: chr ${inf.lib.chr}, ${inf.lib.inheritance}${inf.lib.lethal ? ', homozygous lethal' : ''}${inf.lib.role ? `, ${inf.lib.role}` : ''}`;
    case 'sexchr': return { Y: 'Y chromosome', XX: 'attached-X (compound X)', XY: 'attached X·Y', 0: 'no Y (nullo)' }[inf.sexType] || '';
    case 'allele': {
      const bits = [];
      if (inf.dom.length) bits.push('dominant marker');
      if (inf.rec.length) bits.push('recessive marker');
      if (inf.lethal.length) bits.push('homozygous lethal');
      return `${inf.gene}${inf.allele ? ` allele ${inf.allele}` : ''}${bits.length ? ' — ' + bits.join(', ') : ''}. Click to style.`;
    }
    default: return '';
  }
}

export function renderHomolog(h) {
  if (h.half) return `<span class="gt-half" title="chromosome-3 half of the 2;3 translocation ${esc(h.els[0].raw)} (inherited with it)">${esc(h.els[0].raw)}<sub>3</sub></span>`;
  if (!h.els.length) return '<span class="gt-wt">+</span>';
  return h.els.map((e, i) => (i ? `<span class="gt-sep">${e.sep === ', ' ? ', ' : ' '}</span>` : '') + renderElement(e.raw)).join('');
}

const isWtPair = (pair) => pair.every((h) => !h.half && !h.els.length);

// opts.hide4: omit chromosome 4 if wild type
export function renderGenotype(ind, opts = {}) {
  const chrs = ['X', '2', '3', '4'].filter((c) => !(c === '4' && opts.hide4 && isWtPair(ind['4'])));
  const stacked = rctx.notation === 'stacked';
  const parts = chrs.map((c) => {
    const [a, b] = ind[c];
    if (stacked) {
      return `<span class="chr-stack" data-chr="${c}"><span class="top">${renderHomolog(a)}</span><span class="bot">${renderHomolog(b)}</span></span>`;
    }
    return `<span class="chr" data-chr="${c}">${renderHomolog(a)}<span class="gt-slash">/</span>${renderHomolog(b)}</span>`;
  });
  return `<span class="gt ${stacked ? 'gt-stacked' : ''}">${parts.join('<span class="gt-semi">;</span>')}</span>`;
}

export function renderChips(chips) {
  return chips.map((c) => {
    const st = c.raw ? styleCss(styleFor(c.raw)) : '';
    return `<span class="chip chip-${c.kind}" title="${esc(c.title || '')}"${st ? ` style="${st}"` : ''}>${esc(c.label)}</span>`;
  }).join('');
}

export function plainGenotype(ind) {
  const f = (h) => (h.half ? '' : h.els.length ? h.els.map((e, i) => (i ? e.sep || ' ' : '') + e.raw).join('') : '+');
  return ['X', '2', '3', '4'].map((c) => ind[c].map(f).filter(Boolean).join('/')).join('; ');
}
