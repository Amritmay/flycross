# FlyCross: a *Drosophila melanogaster* cross planner (plan)

**Goal:** a static web app, built locally and later published on GitHub Pages, that does four things:
1. It accepts male and female genotypes. These can be typed exactly as BDSC/FlyBase writes them, looked up by BDSC stock number, or built with the user's own placeholder genes.
2. It predicts every unique progeny class, with ratios, sex, viability and a scorable phenotype.
3. It lets the user pick any progeny and cross it again with a typed genotype, a stock, or any earlier progeny. This can repeat for as many generations as wanted, so the crosses form a tree.
4. It keeps the user's colour and font styling on each gene of interest wherever that gene appears, through every generation.

---

## 1. The biology the engine must model

These rules come from Roote & Prokop 2013 (*G3*), Kaufman 2017 (*Genetics* FlyBook), Miller, Cook & Hawley 2019 ("The joy of balancers", *PLoS Genet*), and the FlyBase and BDSC balancer and aberration pages. The source links are at the end.

| Topic | Rule implemented |
|---|---|
| Karyotype | X (1), Y, 2 (2L/2R), 3 (3L/3R), 4. Sex is set by the X:A ratio. |
| Sex chromosomes | The mother passes on one X. The father's X goes to daughters and his Y goes to sons. Sons are hemizygous for the mother's X, so its recessive alleles show in them. |
| Autosomes | Each parent passes on one homolog of 2, 3 and 4 at random. Chromosomes assort independently. |
| Recombination | Males have none and chromosome 4 has none. A balancer and its homolog behave as indivisible. **Default: every chromosome moves as an intact unit**, the standard way mating schemes are planned. An optional mode for crossing-over between free homologs in females, using map distances, comes in phase 5. |
| Balancers | Built-in data covers FM7a/FM7c/FM6, CyO/SM6a/SM5/SM1, TM3/TM6B/TM6C/TM2/MKRS and the fluorescent versions (Kr>GFP, twi>GFP, Dfd-YFP). Each entry lists the dominant markers it carries, its hidden recessive markers (e.g. TM6B carries e), whether homozygotes are lethal, and whether they are sterile. |
| 2;3 translocations | T(2;3)SM6a-TM6B, TSTL and Xa are inherited as **one unit** that fills one homolog slot on chromosome 2 and one on chromosome 3. |
| Lethality | Genotypes are removed when they are homozygous for a balancer, homozygous for a dominant marker that is lethal when homozygous (Cy, Sb, Hu, Ubx, D, Ly, Dr, Pin…), or homozygous for an allele the user marked lethal. Two different balancers that share a lethal (CyO/SM6a) are also removed. Remaining ratios are then renormalised; for example Cy/+ × Cy/+ gives 2:1. Lethal classes can still be shown greyed out. |
| Sterility | FM7c/FM7c and FM6/FM6 females, and XO males, are flagged as viable but sterile. |
| Attached-X / compound chromosomes | C(1)DX and C(1)RM attached-X, X^Y, and C(2)EN/C(3)EN compounds use special gamete rules: the father's X goes to sons, and nullo/diplo gametes occur. This is phase 5. |
| Phenotype | Shows visible dominant markers; recessive markers only when homozygous or hemizygous (y, w, cn, bw, e, sn…); eye colour from w plus how many mini-white `w[+mC]` copies there are; and y+ or v+ rescue. It adds a "GAL4>UAS active" badge, which GAL80 suppresses. |

## 2. Genotype notation and how the parser reads it

From the BDSC and FlyBase nomenclature, plus a sample of real BDSC stock-list entries:

- `;` separates chromosomes, in the order X ; 2 ; 3 ; 4, with Y written after X when it is listed. `/` separates homologs. A chromosome written only once means **homozygous**. In a male, `X/Y` is implied. `+` means wild type.
- A space separates elements on the same chromosome: `y[1] w[1118]`. After a balancer name, a comma comes before the markers it carries: `TM3, Sb[1] Ser[1]`, `CyO, P{Dfd-EYFP}2`.
- Alleles are written `gene[allele]`, for example `w[1118]`, `w[*]` (allele unknown) and `y[+]`. Brackets can nest.
- Transgenes look like `P{y[+t7.7] w[+mC]=UAS-GFP.nls}attP40`. The markers come before `=` and the construct name after it. The text after `}` is the insertion site or line name. Prefixes include `P{}`, `PBac{}`, `Mi{}`, `MI{}`, `Ti{}`, `TI{}` and `M{}`.
- Aberrations: `Df(2L)…`, `Dp(1;Y)…`, `In(…)`, `T(2;3)…`, `C(1)DX`. The tokenizer must only split on `;`, `/` and `,` that are **outside** brackets, braces and parentheses, because names like `Dp(3;3)` contain semicolons.
- More rules from the BDSC nomenclature, search-tips and FAQ pages:
  - **Chromosome order and Y:** the order is 1, Y, 2, 3, 4. The Y goes in the X slot after `/`. A sex-chromosome slot can hold **three** entries, e.g. `C(1)DX, y[1] f[1]/R(1)2, Bar[1]/Dp(1;Y)y[+]`.
  - **No free Y:** `0` means there is none, e.g. `C(1;Y)1, y[1]/0`.
  - **Attached and compound chromosomes:** attached-XY is written `C(1;Y)n`; the app also accepts `X^Y` and `X^X` as synonyms. Marked Ys are written `Dp(1;Y)B[S]` or `Dp(1;Y)y[+]`.
  - **Commas are not used consistently** between insertions and alleles, so the parser treats a comma and a space the same, except after a balancer or aberration name.
  - **Landing sites in insertion IDs:** the newer form is `Msp300[attP40]`, which is attP40 written as a gene allele. Insertion IDs can be landing sites, cytological bands (`99B`), `X`, or arbitrary line codes (`2`, `AH2.3`).
  - **Characters inside names:** construct names can contain `\`, `::`, `'` and `+`. Greek letters are spelled out (`betaTub60D`, `Delta2-3`).
  - **Balancer markers:** BDSC writes the balancer's core name plus only its variant markers. For example, `TM6B, Tb[1]` implies Hu and e, and `TM3, Sb[1]` implies e and the other TM3 core markers. The knowledge base fills in the implied core markers.
  - **Rare forms:** `:` (for the halves of a compound or translocation) and `&` (several genotypes in one stock) are parsed leniently or flagged.
  - **Test cases:** about 20 real stock strings, checked word for word against FlyBase FBst reports, become parser test cases. They include stocks 3703, 4045, 4248, 6663, 25709, 2506, 8037 and 5137.
- **Main difficulty:** BDSC leaves wild-type chromosomes out. For example, `w[1118]; P{…}attP2` is really X ; + ; 3. Insertion names like `P{…}2` don't say which chromosome they're on. The parser works out the chromosome in this order:
  1. The `Ch # all` field, when the genotype came from a BDSC stock-number lookup.
  2. The element's chromosome from the BDSC component map file.
  3. The built-in knowledge base: balancers, landing sites (attP40 → 2L, attP2 → 3L, VK00033 → 3L, VK00027 → 3R, attP18 → X…), and gene → chromosome arm from the FlyBase gene map.
  4. If it's still unresolved, the user is asked. The editor shows each `;` segment with a chromosome dropdown.
  5. Typed placeholders such as `w; +; TM3/TM6B` are mapped by position.

## 3. Product and UI

```
┌───────────────┬────────────────────────────────────────────────────┐
│ Gene library  │  ♀ Female parent            ×      ♂ Male parent   │
│  + my gene    │  [BDSC # lookup] [paste genotype]   [same]          │
│  (colour,     │  X : [ w[1118] ] / [ FM7a ]          X : w[1118] / Y│
│   bold, ital) │  2 : [ +       ] / [ CyO  ]          2 : …          │
│               │  3 : …                               3 : …          │
│ Balancers &   │  4 : …                                              │
│ markers       │             [ Cross ▶ ]                             │
│ (drag/insert) ├────────────────────────────────────────────────────┤
│               │  F1 progeny  (filter: sex, marker, viable only)     │
│ Saved stocks  │  ratio │ sex │ genotype (styled) │ phenotype │ ⟶ use │
│               ├────────────────────────────────────────────────────┤
│               │  Cross tree: P → F1 → F2 … (click a node to reopen) │
└───────────────┴────────────────────────────────────────────────────┘
```

- **Genotype input**, in three ways that stay in sync:
  - Paste a BDSC string and see it parsed live into chromosome rows.
  - Type a BDSC stock number to auto-fill the genotype.
  - Use the structured editor: each of X, (Y), 2, 3 and 4 has two homolog slots, with autocomplete for balancers, markers and library genes.
- **Gene of interest / placeholders:**
  - Defining one sets its name, chromosome, optional arm or cytology, and whether it's dominant or recessive, lethal when homozygous, or a GAL4/UAS/GAL80 part.
  - It also sets its look: **text colour, bold, italic, underline, highlight**.
  - Styling is stored once per element, keyed by element ID. So the same look appears in parent rows, progeny rows, the cross tree and exports.
  - Any built-in element, such as CyO, can be restyled too.
- **Progeny table:**
  - One row per unique genotype, with its fraction and percentage, sex, viable/lethal/sterile status, and phenotype chips. The phenotype chips are what you'd score under the scope: Cy, Sb, Tb, eye colour, GFP.
  - Optional "expected flies out of N" column.
  - Rows can be grouped by phenotype, so you can see which genotypes look alike.
- **Recursive crossing:**
  - Every progeny row has "Use as ♀ / ♂ in next cross" (only the matching sex). Females carry a "collect virgins" reminder.
  - The other parent can be typed, looked up by stock number, chosen from the library, or picked from **any** earlier generation's progeny.
  - All crosses form a tree you can browse; clicking a node reopens that cross.
- **Persistence and sharing:** projects autosave in the browser (localStorage). Export and import as JSON. A shareable URL with the state encoded in the hash. Print/PDF view of a cross scheme.
- Genotypes display FlyBase-style, with gene names in italics and allele superscripts. You can switch to the raw BDSC bracket text and copy it.

## 4. Architecture

Because Node isn't installed, this is a **plain static site with no build step**: HTML, CSS and native ES-module JavaScript. It runs from `python3 -m http.server` locally and needs no changes for GitHub Pages.

```
index.html
css/app.css
js/
  parser.js        tokenizer + BDSC/FlyBase grammar → Genotype model
  model.js         Genotype, Homolog, Element; canonical form, equality, serialization
  knowledge.js     loads balancers / markers / landing sites / gene map
  engine.js        gametes → zygotes → merge identical → lethality → ratios
  phenotype.js     dominant/recessive scoring, eye colour, GAL4>UAS badges
  render.js        styled genotype rendering (superscripts, user colours)
  ui/*.js          parent editor, gene library, progeny table, cross tree
  store.js         project state, localStorage, JSON/URL export
data/
  balancers.json  markers.json  landing_sites.json  gene_arms.json
  stocks/        BDSC snapshot split into shards by stock number (lazy-loaded)
tools/
  update_bdsc.py   downloads + trims BDSC CSVs → data/stocks (run manually or by GitHub Action)
tests/
  tests.html       in-browser unit tests (parser on real BDSC strings, textbook crosses)
```

**Engine sketch:**
1. Each parent produces gametes as the product, over chromosomes, of the homolog choices for that chromosome. Linked 2;3 units are treated as one choice.
2. The male's choices are X or Y. Each gamete has probability 1/2ⁿ, and duplicate gametes are merged.
3. Zygotes are all pairs of a female and a male gamete.
4. Each zygote is canonicalised (homologs sorted, so A/B and B/A are the same) and merged.
5. Lethality filters are applied, then ratios are renormalised.
6. Results are sorted by phenotype class.

Typical parents have fewer than 64 gametes each, so this enumerates instantly.

**BDSC data:** no API is reachable from a browser, because neither BDSC nor FlyBase sends CORS headers. So the app bundles a trimmed snapshot of `bloomington.csv` with three columns: stock number, genotype and `Ch # all`. The snapshot holds about 92k stocks and is about 0.9 MB gzipped. It also bundles a per-element chromosome map, about 0.5 MB. Both are split into shards and loaded only on lookup. A scheduled GitHub Action can refresh them every week. The app credits BDSC (NIH P40OD018537) and FlyBase (CC BY 4.0).

## 5. Build phases

1. **Core:**
   - Parser that handles real BDSC strings, including chromosome assignment.
   - Knowledge base.
   - Cross engine with lethality.
   - Minimal UI: two text boxes and a progeny table.
   - Test page with about 30 real BDSC genotypes and textbook crosses (Cy/+ × Cy/+ = 2:1; w × w+ X-linked; double-balancer crosses).
2. **Editor and styling:**
   - Structured chromosome editor.
   - Gene library with colours and fonts.
   - Styled rendering everywhere.
3. **Recursive crosses:** "use as parent", the cross tree, picking any progeny, autosave, and export/import/share URL.
4. **BDSC lookup:** `tools/update_bdsc.py`, the data shards, the stock-number box, and attribution.
5. **Genetics extras:** phenotype classes and eye-colour model, GAL4>UAS badges, attached-X and compound chromosomes, optional female recombination with map distances.
6. **Publish:**
   - `git init`, then a GitHub repository.
   - GitHub Pages serving from the `main` root.
   - A weekly GitHub Action to refresh the data.
   - README with screenshots and citations.

## Status (2026-12-04)
- **Phases 1–3 are built.** The parser, knowledge base, engine and phenotype scoring work, along with the editor and gene styling, and recursive crosses with the cross tree, autosave, export/import and share link. The 26 in-browser tests in `tests/` all pass.
- **Phase 4 is built.**
  - Stock-number lookup works against a 91,734-stock snapshot in `data/bdsc/`, built by `tools/update_bdsc.py`.
  - BDSC's own chromosome field places each part of a looked-up genotype.
  - A gene → chromosome table of about 10,700 genes is learned from the snapshot.
  - A weekly GitHub Action refreshes the snapshot.
  - Bulk check (`tests/bdsc.html`):
    - No parse errors and no crashes across all stocks.
    - BDSC's chromosome field lines up with 98.5% of stocks.
    - When guessing without it, the parser agrees with BDSC 95.9% of the time.
    - 99.99% of stocks can be used as a male parent.
- **Phase 6 is done.** The site is live at https://amritmay.github.io/flycross/ and serves from the `main` branch of https://github.com/Amritmay/flycross. The weekly BDSC refresh Action is in place.
- **Next:** phase 5 (genetics extras: optional female recombination, more marker data).

## 6. Decisions (confirmed 2026-12-04)
- **Recombination:** chromosomes move as intact units by default. Female recombination comes later as an optional mode (phase 5).
- **BDSC data:** bundle the trimmed stock-list snapshot, credit BDSC, and consider emailing flystock@iu.edu before the site goes public.
- **Progeny rows:** show genotype, ratio and sex, phenotype chips, and lethal/sterile flags.

## Sources
- Roote & Prokop 2013, *G3* 3:353, https://pmc.ncbi.nlm.nih.gov/articles/PMC3564995/
- Kaufman 2017, *Genetics* FlyBook, https://pmc.ncbi.nlm.nih.gov/articles/PMC5499179/
- Miller, Cook & Hawley 2019, *PLoS Genet*, https://pmc.ncbi.nlm.nih.gov/articles/PMC6837283/
- Miller et al. 2016 and 2018 (balancer chromosome genomics), https://pmc.ncbi.nlm.nih.gov/articles/PMC4938649/ and https://pmc.ncbi.nlm.nih.gov/articles/PMC5873907/
- BDSC pages:
  - Balancers: https://bdsc.indiana.edu/stocks/balancers/balancer_intro.html
  - Translocations: https://bdsc.indiana.edu/stocks/aberration/translocation_overview.html
  - Stock data: https://bdsc.indiana.edu/stocks/stockdata.html
- FlyBase:
  - Balancer reports, e.g. CyO: https://flybase.org/reports/FBba0000025 ; TM3: https://flybase.org/reports/FBba0000047
  - Nomenclature: https://wiki.flybase.org/wiki/FlyBase:Nomenclature
