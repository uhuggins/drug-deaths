#!/usr/bin/env python3
"""
Clean CDC/NCHS VSRR Provisional Drug Overdose Death Counts for the website.

Replicates the original 2021 R pipeline (static-uma.vercel.app/nvss-drug-deaths):
  1. Month name -> month number recode
  2. Date formatting (first of month)
  3. Year-over-year change in 12-month-ending counts by state (was 2019 vs 2020)
  4. Ratio of drug overdose deaths to all deaths by state-month

...then extends it: full-range artifacts (Jan 2015 - present), drug-specific
series (8 ICD-10 T-code classes), peak/decline summaries, and compact columnar
JSON for the Next.js site.

Source: https://data.cdc.gov/api/views/xkb8-kh2a/rows.csv?accessType=DOWNLOAD
Run:   python3 clean.py [--download]
"""

import json
import sys
import urllib.request
from datetime import date, datetime
from pathlib import Path

import pandas as pd

HERE = Path(__file__).parent
RAW = HERE / "raw" / "vsrr_provisional_drug_overdose.csv"
OUT_JSON = HERE.parent / "public" / "data"
OUT_CSV = HERE / "clean"
SOURCE_URL = "https://data.cdc.gov/api/views/xkb8-kh2a/rows.csv?accessType=DOWNLOAD"

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]
MONTH_NUM = {m: i for i, m in enumerate(MONTHS, 1)}

# Indicator -> short key used in JSON artifacts
DRUG_KEYS = {
    "Synthetic opioids, excl. methadone (T40.4)": "synthetic",
    "Heroin (T40.1)": "heroin",
    "Cocaine (T40.5)": "cocaine",
    "Psychostimulants with abuse potential (T43.6)": "meth",
    "Natural & semi-synthetic opioids (T40.2)": "natural",
    "Methadone (T40.3)": "methadone",
    "Opioids (T40.0-T40.4,T40.6)": "opioids",
}
IND_OD = "Number of Drug Overdose Deaths"
IND_ALL = "Number of Deaths"
IND_SPEC = "Percent with drugs specified"


def num(series):
    """'52,404' -> 52404.0; '' -> NaN"""
    return pd.to_numeric(series.astype(str).str.replace(",", "", regex=False),
                         errors="coerce")


def load():
    d = pd.read_csv(RAW, dtype=str)
    # -- original pipeline step 1: month recode --------------------------
    d["Month_num"] = d["Month"].map(MONTH_NUM)
    # -- original pipeline step 2: date formatting -----------------------
    d["date"] = pd.to_datetime(
        d["Year"] + "-" + d["Month_num"].astype(str).str.zfill(2) + "-01")
    d["ym"] = d["date"].dt.strftime("%Y-%m")
    d["value"] = num(d["Data Value"])
    d["predicted"] = num(d["Predicted Value"])
    d["pct_complete"] = num(d["Percent Complete"].str.replace("+", "", regex=False))
    return d.sort_values(["State", "Indicator", "date"])


def series_for(d, state, indicator, months, col="value"):
    sub = d[(d.State == state) & (d.Indicator == indicator)]
    m = dict(zip(sub.ym, sub[col]))
    return [None if pd.isna(m.get(ym)) else round(float(m[ym])) for ym in months]


def main():
    if "--download" in sys.argv:
        print("downloading", SOURCE_URL)
        RAW.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(SOURCE_URL, RAW)

    d = load()
    months = sorted(d.ym.unique())
    latest_ym = months[-1]
    prior_ym = f"{int(latest_ym[:4]) - 1}{latest_ym[4:]}"
    states = sorted(s for s in d.State.unique() if s != "US")
    name_of = dict(zip(d.State, d["State Name"]))

    OUT_JSON.mkdir(parents=True, exist_ok=True)
    OUT_CSV.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------------ us.json
    us = {"months": months, "od": series_for(d, "US", IND_OD, months),
          "odPred": series_for(d, "US", IND_OD, months, "predicted"),
          "all": series_for(d, "US", IND_ALL, months),
          "drugs": {k: series_for(d, "US", ind, months) for ind, k in DRUG_KEYS.items()}}
    (OUT_JSON / "us.json").write_text(json.dumps(us))

    # -------------------------------------------------------------- states.json
    st = {"months": months, "states": {}}
    for s in states + ["US"]:
        st["states"][s] = {
            "name": name_of[s],
            "od": series_for(d, s, IND_OD, months),
            "odPred": series_for(d, s, IND_OD, months, "predicted"),
            "all": series_for(d, s, IND_ALL, months),
        }
    (OUT_JSON / "states.json").write_text(json.dumps(st))

    # --------------------------------------------------------------- drugs.json
    # Which jurisdictions have usable drug-specific data at the latest period?
    spec_ok = []
    for s in states:
        v = d[(d.State == s) & (d.Indicator == list(DRUG_KEYS)[0]) & (d.ym == latest_ym)]
        if len(v) and not pd.isna(v.value.iloc[0]):
            spec_ok.append(s)
    dr = {"months": months, "states": {}}
    for s in spec_ok + ["US"]:
        dr["states"][s] = {k: series_for(d, s, ind, months) for ind, k in DRUG_KEYS.items()}
    (OUT_JSON / "drugs.json").write_text(json.dumps(dr))

    # ------------------------------------------------------------- changes.json
    # Original step 3 generalized: latest 12-mo-ending vs same period prior year
    # (original compared Dec 2020 vs Dec 2019 on Predicted Value).
    # All summary stats (YoY, peak, from-peak, back-to) use PREDICTED values:
    # reported counts at the provisional tail run up to ~20% low in long-delay
    # states (OR, NV, NC), which would overstate their declines.
    changes = {}
    for s in states + ["US"]:
        sub = d[(d.State == s) & (d.Indicator == IND_OD)].set_index("ym")
        get = lambda ym, col: (None if ym not in sub.index or pd.isna(sub.loc[ym, col])
                               else float(sub.loc[ym, col]))
        latest, prior = get(latest_ym, "value"), get(prior_ym, "value")
        latest_p, prior_p = get(latest_ym, "predicted"), get(prior_ym, "predicted")
        vals = sub.predicted.dropna()
        peak_ym, peak_v = (vals.idxmax(), float(vals.max())) if len(vals) else (None, None)
        # "back to the level of": most recent pre-peak month at/below today's value
        back_to = None
        if latest_p is not None and peak_ym:
            pre = vals[vals.index < peak_ym]
            below = pre[pre <= latest_p]
            back_to = below.index[-1] if len(below) else None
        changes[s] = {
            "name": name_of[s], "latest": latest, "latestPred": latest_p,
            "prior": prior,
            "countChange": None if None in (latest_p, prior_p) else round(latest_p - prior_p),
            "pctChange": None if None in (latest_p, prior_p) or not prior_p
                         else round((latest_p - prior_p) / prior_p * 100, 1),
            "peak": peak_v, "peakYm": peak_ym,
            "fromPeakPct": None if None in (latest_p, peak_v) or not peak_v
                           else round((latest_p - peak_v) / peak_v * 100, 1),
            "backTo": back_to,
            "pctComplete": get(latest_ym, "pct_complete"),
            "drugSpecific": s in spec_ok or s == "US",
            # counts this small make percent changes noisy — flag for the UI
            "smallBase": latest_p is not None and latest_p < 250,
            # provisional-tail undercount: how far reported trails predicted (%)
            "tailGapPct": None if None in (latest, latest_p) or not latest
                          else round((latest_p - latest) / latest * 100, 1),
        }
    (OUT_JSON / "changes.json").write_text(json.dumps(changes))

    # --------------------------------------------------------------- ratio.json
    # Original step 4 generalized to the full range.
    ra = {"months": months, "states": {}}
    for s in states + ["US"]:
        od = series_for(d, s, IND_OD, months)
        al = series_for(d, s, IND_ALL, months)
        ra["states"][s] = [None if None in (o, a) or not a else round(o / a * 100, 2)
                          for o, a in zip(od, al)]
    (OUT_JSON / "ratio.json").write_text(json.dumps(ra))

    # ---------------------------------------------------------------- meta.json
    meta = {
        "source": SOURCE_URL,
        "sourcePage": "https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm",
        "downloaded": date.today().isoformat(),
        "dataThrough": latest_ym,
        "priorPeriod": prior_ym,
        "jurisdictions": len(states),
        "drugSpecificJurisdictions": len(spec_ok),
        "noDrugSpecific": sorted(set(states) - set(spec_ok)),
    }
    (OUT_JSON / "meta.json").write_text(json.dumps(meta, indent=2))

    # ----------------------------------------------- parity CSVs (original names)
    d.to_csv(OUT_CSV / "latest_drug_mortality.csv", index=False)
    rows = []
    for s in states:
        c = changes[s]
        rows.append({"State": s, "State Name": c["name"], "Month": latest_ym,
                     f"total_{prior_ym[:4]}": c["prior"], f"total_{latest_ym[:4]}": c["latest"],
                     "count_change": c["countChange"], "pct_change": c["pctChange"]})
    pd.DataFrame(rows).to_csv(OUT_CSV / "monthly_change_drugs.csv", index=False)
    pd.DataFrame([{"State": s, "ym": ym, "ratio": v}
                  for s, vals in ra["states"].items()
                  for ym, v in zip(months, vals)]).to_csv(OUT_CSV / "ratio.csv", index=False)

    sizes = {p.name: f"{p.stat().st_size/1024:.0f}KB" for p in sorted(OUT_JSON.glob('*.json'))}
    print("data through:", latest_ym, "| jurisdictions:", len(states),
          "| drug-specific:", len(spec_ok))
    print("artifacts:", sizes)


if __name__ == "__main__":
    main()
