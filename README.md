# FlyCross: a *Drosophila melanogaster* cross planner

FlyCross is a static web app. You enter the genotypes of a female and a male fly as BDSC/FlyBase writes them, or with your own placeholder genes. It lists every unique progeny class with its sex, frequency, viability and visible phenotype. You can then cross any progeny again, generation after generation.

## Features
- **Reads BDSC/FlyBase notation**:
  - `;` separates chromosomes and `/` separates homologs.
  - It understands `gene[allele]`, `P{markers=construct}site` transgenes, balancers, aberrations, `Dp(1;Y)`, attached-X `C(1)DX` and attached-XY `C(1;Y)`.
  - BDSC leaves out wild-type chromosomes, so FlyCross works out which chromosome each field is from the balancers, landing sites (attP40, attP2, VK…), known genes and your own genes. When it can't tell, it asks you.
- **BDSC stock-number lookup**:
  - Type a stock number, e.g. 4414, and the genotype fills in.
  - BDSC's own chromosome field places each part of the genotype.
  - This comes from a bundled snapshot of the public BDSC stock list (about 92,000 stocks, in `data/bdsc/`), loaded only when you look a stock up.
  - Each looked-up stock links to its BDSC and FlyBase pages.
  - The same snapshot gives a table of about 10,700 genes and their chromosomes. It improves chromosome guessing for genotypes you type yourself.
- **Genetics engine**:
  - Mendelian segregation, with X/Y sex determination by X dose.
  - Removes balancer and dominant-marker homozygotes, deficiencies, and genes you flag as lethal.
  - Moves 2;3 translocation balancers (e.g. T(2;3)CyO-TM6B) as one unit.
  - Handles attached-X and attached-XY inheritance.
  - Flags female-sterile FM7c/FM6 homozygotes and sterile XO males.
- **Phenotype scoring**:
  - Dominant markers (Cy, Sb, Tb, Hu, Ser, Bar, …).
  - Recessive markers, including those hidden on balancers (e.g. TM3/TM6B flies are ebony).
  - Eye colour, including how many mini-white copies there are.
  - y+ and v+ rescue.
  - Fluorescent balancers.
  - GAL4>UAS, LexA>LexAop and QF>QUAS combinations, with GAL80/GAL80ts.
- **Genes of interest**: define placeholders with a chromosome, inheritance, lethality, role (GAL4/UAS…) and your own colour and font. Click any element of a genotype to restyle it. The styling follows the gene into every progeny row and later generation.
- **Recursive crosses**: send any progeny into a new cross ("→ ♀ next cross"), or load progeny from any earlier cross. The cross tree tracks F1, F2, F3 and so on.
- **Cross numbers show the lineage**:
  - Independent crosses are numbered 1, 2, 3. A cross made from the progeny of Cross 1 is 1.1, then 1.2, and its own children are 1.1.1 and so on.
  - When the parents come from two different crosses, the cross follows the female's line: ♀ from 1.1 × ♂ from 2.1 is Cross 1.1.1, and Cross 2.1 shows a ↪ link to it.
  - Deleting a cross never renumbers the others. A cross is renumbered, together with its own children, only when you change the parent it is numbered under. You can add your own name after the number.
- **Phone layout**:
  - On phones, the page detects the device and switches to a layout made for small screens. Computers and tablets keep the desktop layout.
  - The parents and progeny fill the screen, and each progeny class is shown as a card.
  - A bottom bar jumps between Parents and Progeny and opens slide-up panels for Crosses, Genes & markers, and Stocks & project.
  - Add `?view=desktop`, `?view=mobile` or `?view=auto` to the address to override the choice on that device.
- Your work autosaves in the browser. You can also export or import it as JSON, or share it as a link that holds the whole project.

## Run locally
The app is plain HTML, CSS and ES modules, with no build step. It needs any static file server, because browsers block ES modules on `file://`:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Tests are at http://localhost:8000/tests/. A bulk check that parses every BDSC stock is at http://localhost:8000/tests/bdsc.html.

## Updating the BDSC data
```bash
python3 tools/update_bdsc.py
```
This downloads https://bdsc.indiana.edu/pdf/bloomington.csv and rebuilds `data/bdsc/`. The GitHub Action in `.github/workflows/update-bdsc.yml` does the same every week once the repository is on GitHub.

Stock data comes from the **Bloomington Drosophila Stock Center** (NIH P40OD018537). Please credit BDSC. BDSC publishes no explicit redistribution licence for the stock list, so it is worth confirming with flystock@iu.edu before public release.

## Model assumptions
- Chromosomes are inherited intact, so there is no female meiotic recombination yet (a planned option). Males and chromosome 4 don't recombine in reality either.
- Non-lethal classes are assumed fully viable. Mini-white eye colour depends on dose, and in real flies also on where the transgene inserted.

## Sources
- Roote & Prokop 2013, *G3* 3:353 — mating-scheme design
- Kaufman 2017, *Genetics* (FlyBook) — chromosomes and balancers
- Miller, Cook & Hawley 2019, *PLoS Genet* — balancers
- BDSC nomenclature and balancer pages, and FlyBase balancer reports (FBba)
