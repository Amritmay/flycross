#!/usr/bin/env python3
"""Build the bundled BDSC stock snapshot used by FlyCross's stock-number lookup.

Downloads the public Bloomington Drosophila Stock Center stock list
(https://bdsc.indiana.edu/stocks/stockdata.html), keeps only
stock number, genotype and the "Ch # all" chromosome field, and writes
small JSON shards (1000 stock numbers per file) to data/bdsc/ so the browser
only fetches the shard it needs.

Usage:
    python3 tools/update_bdsc.py                 # download and rebuild
    python3 tools/update_bdsc.py --csv FILE      # rebuild from a local copy

Data: Bloomington Drosophila Stock Center (NIH P40OD018537). Please credit BDSC.
"""
import argparse
import csv
import datetime as dt
import io
import json
import os
import re
import sys
import urllib.request

URL = "https://bdsc.indiana.edu/pdf/bloomington.csv"
SHARD = 1000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "bdsc")


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "FlyCross-data-updater/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read(), r.headers.get("Last-Modified")


CH = {"1": "X", "X": "X", "Y": "Y", "2": "2", "3": "3", "4": "4"}
ORDER = {"X": 0, "Y": 1, "2": 2, "3": 3, "4": 4}
GENE_RE = re.compile(r"^([A-Za-z][^\[\]{}()\s]*(?:\([^)]*\)[^\[\]{}()\s]*)?)\[")
INS_GENE_RE = re.compile(r"\}([A-Za-z][^\[\]{}()\s]*)\[")


def split_top(s, seps):
    out, cur, depth = [], "", 0
    for ch in s:
        if ch in "[{(":
            depth += 1
        elif ch in "]})":
            depth = max(0, depth - 1)
        if depth == 0 and ch in seps:
            out.append(cur)
            cur = ""
            continue
        cur += ch
    out.append(cur)
    return out


def field_chromosomes(gt, ch):
    """Same mapping as js/bdsc.js chOverrides (without the parse check)."""
    fields = [f.strip() for f in split_top(gt, ";")]
    while fields and not fields[-1]:
        fields.pop()
    while fields and not fields[0]:
        fields.pop(0)
    chs = [CH[c.strip()] for c in ch.split(";") if c.strip() in CH]
    cands = [chs, [c for c in chs if c != "Y"]]
    if "T(2;3)" in gt:
        cands += [[c for c in chs if c != "3"], [c for c in chs if c not in ("3", "Y")]]
    for c in cands:
        if len(c) == len(fields) and all(ORDER[c[i]] > ORDER[c[i - 1]] for i in range(1, len(c))):
            return list(zip(fields, c))
    return []


def gene_chromosomes(records):
    """Gene symbol -> chromosome, learned from stocks whose chromosome fields are known."""
    votes = {}
    for gt, ch in records:
        for field, chrom in field_chromosomes(gt, ch):
            if chrom == "Y":
                continue
            for hom in split_top(field, "/"):
                for tok in split_top(hom, " ,"):
                    tok = tok.strip()
                    m = GENE_RE.match(tok) if not tok.startswith(("Df(", "Dp(", "In(", "T(", "Tp(", "C(", "R(")) else None
                    genes = [m.group(1)] if m else []
                    genes += INS_GENE_RE.findall(tok)
                    for g in genes:
                        if g.startswith("l(") or len(g) > 40:
                            continue
                        v = votes.setdefault(g, {})
                        v[chrom] = v.get(chrom, 0) + 1
    out = {}
    for g, v in votes.items():
        best, n = max(v.items(), key=lambda kv: kv[1])
        if n / sum(v.values()) >= 0.8:
            out.setdefault(best, []).append(g)
    return {k: sorted(v) for k, v in out.items()}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--csv", help="use a local bloomington.csv instead of downloading")
    args = ap.parse_args()

    if args.csv:
        with open(args.csv, "rb") as f:
            raw = f.read()
        stamp = dt.datetime.utcfromtimestamp(os.path.getmtime(args.csv)).strftime("%Y-%m-%d")
    else:
        raw, last_mod = fetch(URL)
        stamp = dt.datetime.utcnow().strftime("%Y-%m-%d")
        if last_mod:
            try:
                stamp = dt.datetime.strptime(last_mod, "%a, %d %b %Y %H:%M:%S %Z").strftime("%Y-%m-%d")
            except ValueError:
                pass

    text = raw.decode("utf-8", errors="replace").replace("\x1a", "")
    reader = csv.reader(io.StringIO(text, newline=""))
    header = next(reader)
    try:
        i_stk, i_gt, i_ch = header.index("Stk #"), header.index("Genotype"), header.index("Ch # all")
    except ValueError:
        sys.exit(f"Unexpected header: {header}")

    shards = {}
    records = []
    n = 0
    for row in reader:
        if len(row) <= max(i_stk, i_gt, i_ch):
            continue
        stk = row[i_stk].strip()
        if not stk.isdigit():
            continue
        gt = " ".join(row[i_gt].split())
        ch = row[i_ch].strip()
        shards.setdefault(int(stk) // SHARD, {})[stk] = [gt, ch]
        if ch != "wt":
            records.append((gt, ch))
        n += 1

    if n < 1000:
        sys.exit(f"Only {n} stocks parsed; refusing to overwrite the snapshot.")

    os.makedirs(OUT, exist_ok=True)
    for name in os.listdir(OUT):
        if name.startswith("s") and name.endswith(".json"):
            os.remove(os.path.join(OUT, name))
    for k, d in shards.items():
        with open(os.path.join(OUT, f"s{k}.json"), "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    meta = {
        "source": URL,
        "snapshot": stamp,
        "stocks": n,
        "shardSize": SHARD,
        "shards": sorted(shards),
        "credit": "Bloomington Drosophila Stock Center (NIH P40OD018537)",
    }
    genes = gene_chromosomes(records)
    meta["genes"] = sum(len(v) for v in genes.values())
    with open(os.path.join(OUT, "genes.json"), "w", encoding="utf-8") as f:
        json.dump(genes, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1)
    print(f"Wrote {n} stocks in {len(shards)} shards and {meta['genes']} gene locations to {OUT} (snapshot {stamp}).")


if __name__ == "__main__":
    main()
