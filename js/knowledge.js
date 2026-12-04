// Knowledge base: balancers, visible markers, landing sites, gene → chromosome.
// Sources: FlyBase balancer reports (FBba), BDSC balancer & aberration pages,
// Miller, Cook & Hawley 2019 (PLoS Genet), Roote & Prokop 2013 (G3), Kaufman 2017 (Genetics).
// Entries marked "approx" are standard fly-genetics knowledge not individually verified.

export const CHR_LABEL = { X: 'X', Y: 'Y', 2: '2', 3: '3', 4: '4' };

// core = markers carried by the balancer that BDSC does not write out
// (BDSC lists the core symbol plus only *variant* markers, e.g. "TM3, Sb[1]").
export const BALANCERS = [
  { name: 'FM7a', chr: 'X', core: ['Bar[1]', 'y[31d]', 'sc[8]', 'w[a]', 'v[Of]'], homLethal: false,
    note: 'X balancer; homozygous females viable and fertile' },
  { name: 'FM7c', chr: 'X', core: ['Bar[1]', 'y[31d]', 'sc[8]', 'w[a]', 'sn[X2]', 'v[Of]', 'g[4]'], homLethal: false,
    note: 'X balancer; homozygous females sterile (sn[X2])' },
  { name: 'FM7i', chr: 'X', core: ['Bar[1]', 'y[31d]', 'sc[8]', 'w[a]', 'sn[X2]', 'v[Of]', 'g[4]'], homLethal: false,
    note: 'FM7c derivative, usually carries P{ActGFP}JMR3' },
  { name: 'FM7h', chr: 'X', core: ['Bar[1]'], homLethal: false, note: 'X balancer (recessive markers not catalogued here)' },
  { name: 'FM7j', chr: 'X', core: ['Bar[1]'], homLethal: false, note: 'X balancer (recessive markers not catalogued here)' },
  { name: 'FM6', chr: 'X', core: ['Bar[1]', 'y[31d]', 'sc[8]', 'dm[1]'], homLethal: false,
    note: 'X balancer; homozygous females sterile (dm)' },
  { name: 'FM0', chr: 'X', core: ['Bar[1]'], homLethal: false, note: 'X balancer' },
  { name: 'Binsinscy', chr: 'X', core: ['Bar[1]'], homLethal: false, note: 'X balancer' },
  { name: 'CyO', aliases: ['In(2LR)O', 'In(2LR)Cy'], chr: '2', core: ['Cy', 'dp[lvI]', 'pr[1]', 'cn[2]'], homLethal: true,
    note: '2nd-chromosome balancer: Curly wings' },
  { name: 'SM6a', chr: '2', core: ['Cy', 'al[2]', 'dp[lvI]', 'cn[2P]', 'sp[2]'], homLethal: true, note: '2nd-chromosome balancer: Curly' },
  { name: 'SM6b', chr: '2', core: ['Cy', 'al[2]', 'dp[lvI]', 'cn[2P]', 'sp[2]'], homLethal: true, note: '2nd-chromosome balancer: Curly' },
  { name: 'SM5', chr: '2', core: ['Cy', 'al[2]', 'cn[2]', 'lt[v]', 'sp[2]'], homLethal: true, note: '2nd-chromosome balancer: Curly' },
  { name: 'SM1', chr: '2', core: ['Cy', 'al[2]', 'cn[2]', 'sp[2]'], homLethal: true, note: '2nd-chromosome balancer: Curly' },
  { name: 'TM3', aliases: ['In(3LR)TM3'], chr: '3', core: ['e[1]'], homLethal: true,
    note: '3rd-chromosome balancer; usually written with Sb[1] and/or Ser[1]' },
  { name: 'TM6B', aliases: ['In(3LR)TM6B'], chr: '3', core: ['Antp[Hu]', 'e[1]'], homLethal: true,
    note: '3rd-chromosome balancer: Humeral; usually written "TM6B, Tb[1]"' },
  { name: 'TM6', chr: '3', core: ['Antp[Hu]', 'e[1]'], homLethal: true, note: '3rd-chromosome balancer: Humeral' },
  { name: 'TM6C', chr: '3', core: ['e[1]'], homLethal: true, note: '3rd-chromosome balancer; usually "TM6C, Sb[1] Tb[1]"' },
  { name: 'TM2', chr: '3', core: ['Ubx[130]', 'e[s]'], homLethal: true, note: '3rd-chromosome balancer: Ultrabithorax halteres' },
  { name: 'TM1', chr: '3', core: [], homLethal: true, note: '3rd-chromosome balancer' },
  { name: 'TM8', chr: '3', core: [], homLethal: true, note: '3rd-chromosome balancer' },
  { name: 'TMS', chr: '3', core: ['Sb[1]'], homLethal: true, note: '3rd-chromosome balancer: Stubble (approx)' },
  { name: 'MKRS', chr: '3', core: ['M(3)76A[1]', 'kar[1]', 'ry[2]', 'Sb[1]'], homLethal: true,
    note: '3rd-chromosome balancer (proximal regions only): Stubble' },
  { name: 'T(2;3)CyO-TM6B', aliases: ['CyO-TM6B', 'T(2;3)B3', 'B3', 'CyO:TM6B'], chr: '2', t23: true,
    core: ['Cy', 'dp[lvI]', 'pr[1]', 'cn[2]', 'Antp[Hu]', 'e[1]'], homLethal: true,
    note: '2;3 translocation double balancer: 2 and 3 are inherited together' },
  { name: 'T(2;3)SM6a-TM6B', aliases: ['SM6a-TM6B', 'SM6a:TM6B'], chr: '2', t23: true,
    core: ['Cy', 'al[2]', 'dp[lvI]', 'cn[2P]', 'sp[2]', 'Antp[Hu]', 'e[1]'], homLethal: true,
    note: '2;3 translocation double balancer' },
  { name: 'T(2;3)TSTL', aliases: ['TSTL'], chr: '2', t23: true, core: ['Cy', 'Antp[Hu]', 'e[1]'], homLethal: true,
    note: '2;3 translocation double balancer (CyO:TM6B)' },
  { name: 'T(2;3)TSTL14', aliases: ['TSTL14'], chr: '2', t23: true, core: ['Cy', 'Antp[Hu]', 'e[1]'], homLethal: true,
    note: '2;3 translocation double balancer (SM5:TM6B)' },
];

export const BALANCER_INDEX = {};
for (const b of BALANCERS) {
  for (const n of [b.name, ...(b.aliases || [])]) {
    BALANCER_INDEX[n] = b;
    BALANCER_INDEX[n.toLowerCase()] = b;
  }
}

// Dominant visible markers. homLethal = recessive lethal (homozygote dies).
export const DOMINANT = {
  Cy:     { label: 'Curly', desc: 'wings curled up', chr: '2', homLethal: true },
  Sb:     { label: 'Stubble', desc: 'short, thick bristles', chr: '3', homLethal: true },
  Ser:    { label: 'Serrate', desc: 'notched wing tips', chr: '3', homLethal: false },
  Tb:     { label: 'Tubby', desc: 'short, fat larvae & pupae', chr: '3', homLethal: false },
  Hu:     { label: 'Humeral', desc: 'extra humeral bristles', chr: '3', homLethal: true },
  Bar:    { label: 'Bar', desc: 'narrow bar-shaped eyes', chr: 'X', homLethal: false },
  Dr:     { label: 'Drop', desc: 'small eyes', chr: '3', homLethal: true },
  D:      { label: 'Dichaete', desc: 'wings held out, no alula', chr: '3', homLethal: true },
  Ly:     { label: 'Lyra', desc: 'lyre-shaped wings', chr: '3', homLethal: true },
  Ubx:    { label: 'Ultrabithorax', desc: 'enlarged halteres', chr: '3', homLethal: true },
  Ki:     { label: 'Kinked', desc: 'kinked bristles', chr: '3', homLethal: false },
  Sco:    { label: 'Scutoid', desc: 'missing scutellar bristles', chr: '2', homLethal: true },
  Pin:    { label: 'Pin', desc: 'short tapered bristles', chr: '2', homLethal: true },
  Gla:    { label: 'Glazed', desc: 'small glazed eyes', chr: '2', homLethal: true },
  If:     { label: 'Irregular facets', desc: 'small rough eyes', chr: '2', homLethal: false },
  Bc:     { label: 'Black cells', desc: 'black crystal cells in larvae', chr: '2', homLethal: false },
  Sp:     { label: 'Sternopleural', desc: 'extra sternopleural bristles', chr: '2', homLethal: true },
  Tft:    { label: 'Tufted', desc: 'extra dorsocentral bristles', chr: '2', homLethal: true },
  Xa:     { label: 'Xa', desc: 'narrow nicked wings (T(2;3)ap[Xa])', chr: '2', homLethal: true },
  Minute: { label: 'Minute', desc: 'thin bristles, slow development', chr: null, homLethal: true },
  eyD:    { label: 'Eyeless-Dominant', desc: 'reduced eyes', chr: '4', homLethal: true },
};

export function dominantIdFor(gene, allele) {
  const A = allele || '';
  if (A.startsWith('+')) return null;
  switch (gene) {
    case 'Cy': return 'Cy';
    case 'Duox': return /^Cy/.test(A) ? 'Cy' : null;
    case 'Sb': return 'Sb';
    case 'Ser': return 'Ser';
    case 'Tb': return 'Tb';
    case 'Hu': return 'Hu';
    case 'Antp': return /^Hu/.test(A) ? 'Hu' : null;
    case 'B': case 'Bar': return 'Bar';
    case 'Dr': return 'Dr';
    case 'D': return 'D';
    case 'Ly': return 'Ly';
    case 'Ubx': return /^(bx|pbx|abx|bxd)/.test(A) ? null : 'Ubx';
    case 'Ki': return 'Ki';
    case 'sna': return /^Sco/.test(A) ? 'Sco' : null;
    case 'Sco': return 'Sco';
    case 'betaTub60D': return /^Pin/.test(A) ? 'Pin' : null;
    case 'Pin': return 'Pin';
    case 'wg': return /^Gla/.test(A) ? 'Gla' : null;
    case 'Gla': return 'Gla';
    case 'Kr': return /^If/.test(A) ? 'If' : null;
    case 'If': return 'If';
    case 'Bc': return 'Bc';
    case 'Sp': return 'Sp';
    case 'Tft': return 'Tft';
    case 'Xa': return 'Xa';
    case 'ey': return /^D/.test(A) ? 'eyD' : null;
  }
  if (/^M\(\d[LR]?\)/.test(gene)) return 'Minute';
  return null;
}

// Recessive visible markers (expressed when homozygous / hemizygous).
export const RECESSIVE = {
  y:   { label: 'yellow', desc: 'yellow body', chr: 'X', cat: 'body' },
  w:   { label: 'white', desc: 'white eyes', chr: 'X', cat: 'eye' },
  sc:  { label: 'scute', desc: 'missing bristles', chr: 'X', cat: 'bristle' },
  sn:  { label: 'singed', desc: 'singed bristles', chr: 'X', cat: 'bristle' },
  v:   { label: 'vermilion', desc: 'bright red eyes', chr: 'X', cat: 'eye' },
  f:   { label: 'forked', desc: 'forked bristles', chr: 'X', cat: 'bristle' },
  m:   { label: 'miniature', desc: 'small wings', chr: 'X', cat: 'wing' },
  g:   { label: 'garnet', desc: 'garnet eyes', chr: 'X', cat: 'eye' },
  cv:  { label: 'crossveinless', desc: 'no wing crossveins', chr: 'X', cat: 'wing' },
  ct:  { label: 'cut', desc: 'cut wings', chr: 'X', cat: 'wing' },
  car: { label: 'carnation', desc: 'carnation eyes', chr: 'X', cat: 'eye' },
  pn:  { label: 'prune', desc: 'prune eyes', chr: 'X', cat: 'eye' },
  lz:  { label: 'lozenge', desc: 'lozenge eyes', chr: 'X', cat: 'eye' },
  ec:  { label: 'echinus', desc: 'rough eyes', chr: 'X', cat: 'eye' },
  dm:  { label: 'diminutive', desc: 'small; females sterile', chr: 'X', cat: 'other' },
  dp:  { label: 'dumpy', desc: 'truncated wings', chr: '2', cat: 'wing' },
  b:   { label: 'black', desc: 'black body', chr: '2', cat: 'body' },
  pr:  { label: 'purple', desc: 'purple eyes', chr: '2', cat: 'eye' },
  cn:  { label: 'cinnabar', desc: 'bright red eyes', chr: '2', cat: 'eye' },
  vg:  { label: 'vestigial', desc: 'vestigial wings', chr: '2', cat: 'wing' },
  bw:  { label: 'brown', desc: 'brown eyes', chr: '2', cat: 'eye' },
  al:  { label: 'aristaless', desc: 'reduced aristae', chr: '2', cat: 'other' },
  lt:  { label: 'light', desc: 'light eyes', chr: '2', cat: 'eye' },
  sp:  { label: 'speck', desc: 'dark speck at wing base', chr: '2', cat: 'wing' },
  st:  { label: 'scarlet', desc: 'bright red eyes', chr: '3', cat: 'eye' },
  ry:  { label: 'rosy', desc: 'rosy eyes', chr: '3', cat: 'eye' },
  e:   { label: 'ebony', desc: 'dark body', chr: '3', cat: 'body' },
  ca:  { label: 'claret', desc: 'claret eyes', chr: '3', cat: 'eye' },
  kar: { label: 'karmoisin', desc: 'karmoisin eyes', chr: '3', cat: 'eye' },
  cu:  { label: 'curled', desc: 'curled wings', chr: '3', cat: 'wing' },
  h:   { label: 'hairy', desc: 'extra hairs', chr: '3', cat: 'bristle' },
  th:  { label: 'thread', desc: 'thread-like arista', chr: '3', cat: 'other' },
  ss:  { label: 'spineless', desc: 'short bristles', chr: '3', cat: 'bristle' },
  ro:  { label: 'rough', desc: 'rough eyes', chr: '3', cat: 'eye' },
  sr:  { label: 'stripe', desc: 'dark thoracic stripe', chr: '3', cat: 'body' },
  se:  { label: 'sepia', desc: 'sepia eyes', chr: '3', cat: 'eye' },
  ey:  { label: 'eyeless', desc: 'reduced eyes', chr: '4', cat: 'eye' },
  ci:  { label: 'cubitus interruptus', desc: 'interrupted wing vein', chr: '4', cat: 'wing' },
  sv:  { label: 'shaven', desc: 'missing bristles', chr: '4', cat: 'bristle' },
};

export function recessiveIdFor(gene, allele) {
  const A = allele || '';
  if (A.startsWith('+')) return null;
  if (gene === 'Adc') return /^b/.test(A) ? 'b' : null;
  if (gene === 'Myc') return /^dm/.test(A) ? 'dm' : null;
  if (gene === 'ey' && /^D/.test(A)) return null;
  if (gene === 'bw' && /^D/.test(A)) return null;
  return RECESSIVE[gene] ? gene : null;
}

// Partial white alleles → eye colour description.
export const W_PARTIAL = { a: 'apricot', e: 'eosin', ch: 'cherry', bf: 'buff', co: 'coral', sat: 'satsuma', bl: 'blood' };

// phiC31 / landing sites → chromosome.
export const LANDING_SITES = {
  attP18: 'X', attP3: 'X', 'ZH-2A': 'X',
  attP40: '2', VK00037: '2', attP1: '2', attP16: '2', 'ZH-51C': '2', 'ZH-51D': '2', 'ZH-22A': '2', 'ZH-58A': '2',
  'su(Hw)attP5': '2',
  attP2: '3', VK00033: '3', VK00005: '3', VK00013: '3', VK00027: '3', VK00040: '3', 'ZH-86Fb': '3', 'ZH-68E': '3',
  'ZH-96E': '3',
  'ZH-102D': '4',
};

// Common genes → chromosome (used only to guess which ";" field is which chromosome).
const G = (chr, list) => Object.fromEntries(list.split(/\s+/).filter(Boolean).map((g) => [g, chr]));
export const GENE_CHR = {
  ...G('X', 'y ac sc w N dor ec rb cv ct sn lz ras v m dy g sd f car B Bar ptg Myc dm ovo otu Sxl elav pn sev Appl para shi per sog dsh arm ogre mei-P26 Fmr1x'),
  ...G('2', 'Cy Duox Sp dp b Adc pr cn vg bw al lt sp nub stw Sco sna Pin betaTub60D Bc Kr If wg Gla Msp300 ed en dpp Egfr tim shg bsk L Tft eya Rab6 gammaTub37C'),
  ...G('3', 'Sb Ser Tb Hu Antp Ubx abd-A Abd-B Dr D Ly Ki e ry st ca kar h th cu sr ro pp ss se Dfd hh Dl kni ri sep ftz tra dsx Fmr1 pnt cnc puc btl how pum wnd Fit1 Fit2 Cad87A'),
  ...G('4', 'ey ci sv gvl svn toy PlexB pan'),
};

// Add gene → chromosome entries learned from the BDSC snapshot (data/bdsc/genes.json).
// Curated entries above take precedence.
export function extendGeneChr(byChr) {
  let n = 0;
  for (const [chr, genes] of Object.entries(byChr || {})) {
    for (const g of genes) if (!(g in GENE_CHR)) { GENE_CHR[g] = chr; n++; }
  }
  return n;
}

// Polytene band number → chromosome (1–20 X, 21–60 chr2, 61–100 chr3, 101–102 chr4).
export function cytoChr(n) {
  if (n >= 1 && n <= 20) return 'X';
  if (n <= 60) return '2';
  if (n <= 100) return '3';
  if (n <= 102) return '4';
  return null;
}

export function normChr(s) {
  if (!s) return null;
  if (s === '1' || s === 'X') return 'X';
  if (s === 'Y') return 'Y';
  const m = /^([234])/.exec(s);
  return m ? m[1] : null;
}

// Verified BDSC genotype strings (checked against FlyBase FBst reports) used as examples.
export const EXAMPLES = [
  { stock: '7019', text: 'w[*]; P{w[+mC]=tubP-GAL80[ts]}20; TM2/TM6B, Tb[1]' },
  { stock: '4414', text: 'y[1] w[*]; P{w[+mC]=Act5C-GAL4}25FO1/CyO, y[+]' },
  { stock: '3703', text: 'w[1118]/Dp(1;Y)y[+]; CyO/nub[1] Adc[b-1] sna[Sco] lt[1] stw[3]; MKRS/TM6B, Tb[1]' },
  { stock: '6663', text: 'w[1118]; Dr[Mio]/TM3, P{w[+mC]=GAL4-twi.G}2.3, P{UAS-2xEGFP}AH2.3, Sb[1] Ser[1]' },
  { stock: '5137', text: 'y[1] w[*]; P{w[+mC]=UAS-mCD8::GFP.L}LL5, P{UAS-mCD8::GFP.L}2' },
  { stock: '25709', text: 'y[1] v[1] P{y[+t7.7]=nanos-phiC31\\int.NLS}X; P{y[+t7.7]=CaryP}Msp300[attP40]' },
  { stock: '36303', text: 'y[1] v[1]; P{y[+t7.7]=CaryP}attP2' },
  { stock: '35785', text: 'y[1] sc[*] v[1] sev[21]; P{y[+t7.7] v[+t1.8]=VALIUM20-mCherry.RNAi}attP2' },
  { stock: '2506', text: 'y[1] w[*]; T(2;3)CyO-TM6B, Tb[1]/betaTub60D[Pin-88K]' },
  { stock: '8037', text: 'Df(1)ED7413, w[1118] P{w[+mW.Scer\\FRT.hs3]=3\'.RS5+3.3\'}ED7413/FM7j, Bar[1]' },
  { stock: '4045', text: 'C(1)DX, y[1] f[1]/R(1)2, Bar[1]/Dp(1;Y)y[+]; Dp(?;2)bw[D], bw[D]' },
  { stock: '4408', text: 'C(1;Y)1, y[1]/0; ry[506]' },
  { stock: 'Canton-S', text: '+' },
  { stock: 'w1118', text: 'w[1118]' },
];

// Quick-insert chips shown in the sidebar.
export const QUICK_INSERT = ['CyO', 'TM3, Sb[1]', 'TM6B, Tb[1]', 'TM3, Ser[1]', 'FM7a', 'FM7c', 'MKRS', 'SM6a', 'Sco', 'Sb[1]', 'w[1118]', 'y[1] w[*]', '+'];
