# The Reversal — U.S. Drug Overdose Deaths, 2015–2026

A 2026 replication and update of the 2021 Observable notebook
[Drug Overdose Deaths during COVID-19](https://observablehq.com/@uma/drug-deaths)
(and its companion [R cleaning workbook](https://static-uma.vercel.app/nvss-drug-deaths)).

The original charted the pandemic surge through December 2020. This site re-runs the
analysis against the latest CDC/NCHS **VSRR Provisional Drug Overdose Death Counts**
(data through the 12 months ending **February 2026**) and finds the story inverted:
deaths peaked in mid-2023 (111,466 reported / 112,412 delay-adjusted) and have fallen
across 30 consecutive 12-month-ending periods — down ~39%, back to mid-2019 levels —
with heroin deaths down 88% from their 2017 peak and fentanyl deaths less than half
their 2023 peak. A Mountain West counter-trend (NM +27%, CO +14%, AZ +8% year-over-year)
is the newest wrinkle. All summary statistics use predicted (delay-adjusted) counts;
small-base jurisdictions (<~250 deaths/yr) are flagged with a dagger sitewide.

## Stack

- **Data pipeline** — `data-pipeline/clean.py` (Python/pandas). Replicates the original
  R steps (month recode → date → YoY change → drug/total-death ratio) and writes compact
  JSON artifacts to `public/data/` plus parity CSVs (original filenames) to
  `data-pipeline/clean/`.
- **Site** — Next.js 15 (App Router, TypeScript) + D3 v7. All charts are hand-built
  React+D3 components in `components/charts/`: annotated national epidemic curve,
  drug-class lines + small multiples, tile-grid map (4 modes, after the original's
  GridMap), decline-from-peak dot plot, the original's movable-reference index chart,
  and a full state explorer (54 jurisdictions incl. DC, NYC, and Puerto Rico).
- **Design** — no webfonts: Georgia serif for prose (the original notebook's face),
  system sans for data/UI. Light + dark via CSS custom properties;
  categorical palette CVD-validated in both modes. The indigo sidebar is an homage to
  the original's `rmdformats::readthedown` theme.

## Commands

```bash
npm run data    # re-download CDC data + rebuild all artifacts
npm run dev     # dev server
npm run build   # production build
```

## Replication notes (2021 → 2026 methodology changes)

Verified July 2026 against the live Socrata API, Wayback captures of the 2021
technical notes, and an archived 2021 CSV:

- Schema and indicator labels unchanged; same three data-quality rules.
- Reporting lag cut from 6 to 4 months (early 2022).
- Delay-adjustment model now fit on final 2024 data (was 2019); 2015–2024 anchored to final files.
- Drug-specificity coverage expanded from 42 to 52 jurisdictions (LA still excluded;
  FL/NC/ND/NV/OR fail criteria for the latest period), with history backfilled.
- Puerto Rico added May 2026 (backfilled to 2015; **not** in the US total).
- `Percent Complete` is now plain numeric (was `100`/`99.5+`).
- No updates were published Oct–Dec 2025 (federal shutdown); monthly cadence resumed Jan 2026.

Source: https://data.cdc.gov/d/xkb8-kh2a
