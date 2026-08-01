"use client";

import { useMemo, useState } from "react";
import { area, bisector, curveMonotoneX, line, max, scaleLinear, scalePoint, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import { useSelectedState } from "@/components/StateContext";
import ChartFrame from "@/components/ui/ChartFrame";
import StatTile from "@/components/ui/StatTile";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { DRUG_COLORS, DRUG_LABELS } from "@/lib/types";
import { fmtCompact, fmtInt, fmtPct, fmtSigned, ymLabel, ymShort, ymToDate } from "@/lib/format";

const MONTH_ABBR = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

export default function StateExplorer() {
  const data = useData();
  const { state, setState } = useSelectedState();

  const c = data?.changes[state];
  const stateNames = useMemo(() => {
    if (!data) return [];
    return Object.entries(data.states.states)
      .map(([code, s]) => ({ code, name: s.name }))
      .sort((a, b) => (a.code === "US" ? -1 : b.code === "US" ? 1 : a.name.localeCompare(b.name)));
  }, [data]);

  if (!data || !c) return null;

  return (
    <div>
      <div className="controls" style={{ marginBottom: 6 }}>
        <label htmlFor="state-select" className="smallcaps" style={{ marginRight: 4 }}>
          Jurisdiction
        </label>
        <select
          id="state-select"
          className="select"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          {stateNames.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        {!c.drugSpecific && (
          <span style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--muted)" }}>
            Drug-specific detail unavailable for this jurisdiction (data-quality criteria not met).
          </span>
        )}
        {c.tailGapPct != null && c.tailGapPct > 5 && (
          <span style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--muted)" }}>
            Reporting here runs unusually late: the newest reported counts sit ~{Math.round(c.tailGapPct)}%
            below the delay-adjusted estimate, so the line&apos;s recent dip is partly artifact.
          </span>
        )}
        {c.smallBase && (
          <span style={{ fontFamily: "var(--sans)", fontSize: 12.5, color: "var(--muted)" }}>
            Fewer than ~250 deaths/year — percent changes are volatile.
          </span>
        )}
      </div>

      <div className="stat-row">
        <StatTile
          label={`Deaths, 12 mo. ending ${ymShort(data.meta.dataThrough)}`}
          value={c.latest != null ? fmtInt(c.latest) : "—"}
          delta={c.latestPred != null ? `${fmtInt(c.latestPred)} predicted` : undefined}
          deltaTone="plain"
        />
        <StatTile
          label="vs. one year earlier"
          value={c.pctChange != null ? fmtPct(c.pctChange) : "—"}
          delta={c.countChange != null ? `${fmtSigned(c.countChange)} deaths` : undefined}
          deltaTone={c.pctChange != null ? (c.pctChange > 0 ? "bad" : "good") : "plain"}
        />
        <StatTile
          label="From this state's peak"
          value={c.fromPeakPct != null ? fmtPct(c.fromPeakPct) : "—"}
          delta={c.peakYm ? `peaked ${ymShort(c.peakYm)} at ${fmtInt(c.peak!)} (adj.)` : undefined}
          deltaTone={c.fromPeakPct != null ? (c.fromPeakPct < 0 ? "good" : "bad") : "plain"}
        />
        <StatTile
          label="Current level last seen"
          value={c.backTo ? c.backTo.slice(0, 4) : "pre-2015"}
          delta="last pre-peak month at/below today's count"
          deltaTone="plain"
        />
      </div>

      <TrendPanel />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 0, columnGap: 20 }}>
        <YearCompare stateName={data.states.states[state]?.name ?? state} />
        <RatioPanel stateName={data.states.states[state]?.name ?? state} />
      </div>
      {c.drugSpecific && <DrugMixPanel />}
    </div>
  );
}

/* ------------------------------------------------------------- trend panel */
function TrendPanel() {
  const data = useData();
  const { state } = useSelectedState();
  const { ref, width } = useMeasure();
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const H = 260;
  const M = { top: 34, right: 72, bottom: 26, left: 46 };

  const model = useMemo(() => {
    if (!data || !width) return null;
    const s = data.states.states[state];
    const months = data.states.months;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);
    const yMax = (max(s.od, (d) => d ?? 0) ?? 0) * 1.12 || 10;
    const y = scaleLinear().domain([0, yMax]).range([H - M.bottom, M.top]);
    const idx = months.map((_, i) => i);
    const path = line<number>()
      .defined((i) => s.od[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(s.od[i]!))
      .curve(curveMonotoneX)(idx);
    const fill = area<number>()
      .defined((i) => s.od[i] != null)
      .x((i) => x(dates[i]))
      .y0(y(0))
      .y1((i) => y(s.od[i]!))
      .curve(curveMonotoneX)(idx);
    const peakV = max(s.od, (d) => d ?? 0) ?? 0;
    const peakI = s.od.indexOf(peakV);
    let lastI = s.od.length - 1;
    while (lastI > 0 && s.od[lastI] == null) lastI--;
    return { s, months, dates, x, y, path, fill, peakI, peakV, lastI };
  }, [data, width, state]);

  if (!data) return null;
  const name = data.states.states[state]?.name ?? state;

  return (
    <ChartFrame
      title={`${name}: drug overdose deaths, 2015–2026`}
      infoText="12-month-ending counts, reported. Each point is the count of deaths in the year ending that month, not a monthly total."
      compact
      table={() => (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">12 mo. ending</th>
                <th scope="col">Drug overdose deaths</th>
                <th scope="col">All deaths</th>
              </tr>
            </thead>
            <tbody>
              {data.states.months.map((m, i) => (
                <tr key={m}>
                  <td>{ymShort(m)}</td>
                  <td>{data.states.states[state].od[i] != null ? fmtInt(data.states.states[state].od[i]!) : "—"}</td>
                  <td>{data.states.states[state].all[i] != null ? fmtInt(data.states.states[state].all[i]!) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    >
      <div ref={ref}>
        {model && (
          <svg width={width} height={H} role="img" aria-label={`Trend of drug overdose deaths in ${name}.`}>
            {model.y.ticks(4).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11}>
                  {t >= 1000 ? `${t / 1000}k` : t}
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(2)!).map((d) => (
              <text key={+d} x={model.x(d)} y={H - M.bottom + 18} textAnchor="middle" fill="var(--muted)" fontSize={11}>
                {d.getUTCFullYear()}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />
            <path d={model.fill ?? undefined} fill="var(--accent)" opacity={0.08} />
            <path d={model.path ?? undefined} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {/* peak + end labels */}
            <circle cx={model.x(model.dates[model.peakI])} cy={model.y(model.peakV)} r={4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
            <text x={model.x(model.dates[model.peakI])} y={model.y(model.peakV) - 10} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="var(--ink)">
              {fmtCompact(model.peakV)} · {ymShort(model.months[model.peakI]).replace(" 20", " '")}
            </text>
            {model.s.od[model.lastI] != null && (
              <text x={model.x(model.dates[model.lastI]) + 8} y={model.y(model.s.od[model.lastI]!)} dy="0.32em" fontSize={11.5} fontWeight={700} fill="var(--ink)">
                {fmtCompact(model.s.od[model.lastI]!)}
              </text>
            )}

            {hover != null && (
              <g pointerEvents="none">
                <line x1={model.x(model.dates[hover])} x2={model.x(model.dates[hover])} y1={M.top} y2={H - M.bottom} stroke="var(--ink-2)" strokeWidth={1} />
                {model.s.od[hover] != null && (
                  <circle cx={model.x(model.dates[hover])} cy={model.y(model.s.od[hover]!)} r={4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                )}
              </g>
            )}
            <rect
              x={M.left}
              y={M.top}
              width={Math.max(0, width - M.left - M.right)}
              height={H - M.top - M.bottom}
              fill="transparent"
              onPointerMove={(e) => {
                const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                const date = model.x.invert(e.clientX - rect.left);
                const i = Math.min(model.months.length - 1, Math.max(0, bisector((d: Date) => d).center(model.dates, date)));
                setHover(i);
                setTip({
                  x: model.x(model.dates[i]),
                  y: e.clientY - rect.top,
                  content: (
                    <>
                      <div className="tt-date">{ymLabel(model.months[i])}</div>
                      <TooltipRow color="var(--accent)" label="Deaths" value={model.s.od[i] != null ? fmtInt(model.s.od[i]!) : "—"} />
                    </>
                  ),
                });
              }}
              onPointerLeave={() => {
                setHover(null);
                setTip(null);
              }}
            />
          </svg>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}

/* -------------------------------------------------- calendar-year compare */
function YearCompare({ stateName }: { stateName: string }) {
  const data = useData();
  const { state } = useSelectedState();
  const { ref, width } = useMeasure();
  const [tip, setTip] = useState<TooltipState | null>(null);
  const H = 230;
  const M = { top: 14, right: 16, bottom: 26, left: 44 };

  const model = useMemo(() => {
    if (!data || !width) return null;
    const s = data.states.states[state];
    const months = data.states.months;
    const latestYear = +data.meta.dataThrough.slice(0, 4);
    const years = [latestYear - 2, latestYear - 1, latestYear];
    const colors = ["var(--ink-2)", "var(--surge)", "var(--accent)"];
    const byYear = years.map((yr) => {
      const vals: (number | null)[] = Array(12).fill(null);
      months.forEach((m, i) => {
        if (+m.slice(0, 4) === yr) vals[+m.slice(5, 7) - 1] = s.od[i];
      });
      return { yr, vals };
    });
    const x = scalePoint<number>().domain([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).range([M.left, width - M.right]);
    const all = byYear.flatMap((y) => y.vals).filter((v): v is number => v != null);
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const pad = (hi - lo) * 0.15 || 10;
    const y = scaleLinear().domain([Math.max(0, lo - pad), hi + pad]).range([H - M.bottom, M.top]);
    return { byYear, colors, x, y, years };
  }, [data, width, state]);

  return (
    <ChartFrame
      title={`${stateName}: last three years`}
      infoText="12-month-ending counts by calendar month, so each of the three lines already smooths a rolling year of data."
      compact
    >
      {model && (
        <div style={{ display: "flex", gap: 14, fontSize: 12.5, fontFamily: "var(--sans)", color: "var(--ink-2)" }}>
          {model.byYear.map(({ yr }, yi) => (
            <span key={yr} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 14, borderTop: "2.5px solid", borderTopColor: model.colors[yi], borderRadius: 2 }} />
              <b style={{ color: "var(--ink)" }}>{yr}</b>
            </span>
          ))}
        </div>
      )}
      <div ref={ref}>
        {model && (
          <svg width={width} height={H} role="img" aria-label="Monthly comparison of the last three calendar years.">
            {model.y.ticks(4).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11}>
                  {t >= 1000 ? `${(t / 1000).toFixed(1)}k` : t}
                </text>
              </g>
            ))}
            {MONTH_ABBR.map((mAb, i) => (
              <text key={i} x={model.x(i)} y={H - M.bottom + 18} textAnchor="middle" fill="var(--muted)" fontSize={11}>
                {mAb}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />
            {model.byYear.map(({ yr, vals }, yi) => {
              const p = line<number>()
                .defined((i) => vals[i] != null)
                .x((i) => model.x(i)!)
                .y((i) => model.y(vals[i]!))
                .curve(curveMonotoneX)([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
              return <path key={yr} d={p ?? undefined} fill="none" stroke={model.colors[yi]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />;
            })}
            <rect
              x={M.left}
              y={M.top}
              width={Math.max(0, width - M.left - M.right)}
              height={H - M.top - M.bottom}
              fill="transparent"
              onPointerMove={(e) => {
                const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                const px = e.clientX - rect.left;
                const step = model.x.step();
                const i = Math.min(11, Math.max(0, Math.round((px - M.left) / step)));
                setTip({
                  x: model.x(i)!,
                  y: e.clientY - rect.top,
                  content: (
                    <>
                      <div className="tt-date">
                        {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][i]}
                      </div>
                      {model.byYear.map(({ yr, vals }, yi) => (
                        <TooltipRow key={yr} color={model.colors[yi]} label={String(yr)} value={vals[i] != null ? fmtInt(vals[i]!) : "—"} />
                      ))}
                    </>
                  ),
                });
              }}
              onPointerLeave={() => setTip(null)}
            />
          </svg>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------ ratio panel */
function RatioPanel({ stateName }: { stateName: string }) {
  const data = useData();
  const { state } = useSelectedState();
  const { ref, width } = useMeasure();
  const [tip, setTip] = useState<TooltipState | null>(null);
  const H = 230;
  const M = { top: 14, right: 40, bottom: 26, left: 40 };

  const model = useMemo(() => {
    if (!data || !width) return null;
    const vals = data.ratio.states[state];
    if (!vals) return null;
    const months = data.ratio.months;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);
    const yMax = (max(vals, (d) => d ?? 0) ?? 1) * 1.15;
    const y = scaleLinear().domain([0, yMax]).range([H - M.bottom, M.top]);
    const p = line<number>()
      .defined((i) => vals[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(vals[i]!))
      .curve(curveMonotoneX)(months.map((_, i) => i));
    const peakV = max(vals, (d) => d ?? 0) ?? 0;
    const peakI = vals.indexOf(peakV);
    return { vals, months, dates, x, y, p, peakI, peakV };
  }, [data, width, state]);

  return (
    <ChartFrame
      title={`${stateName}: share of all deaths`}
      infoText="Drug overdose deaths as a percentage of deaths from all causes, over the full record."
      compact
    >
      <div ref={ref}>
        {model && (
          <svg width={width} height={H} role="img" aria-label="Drug overdose deaths as a share of all deaths.">
            {model.y.ticks(4).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11}>
                  {t}%
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(2)!).map((d) => (
              <text key={+d} x={model.x(d)} y={H - M.bottom + 18} textAnchor="middle" fill="var(--muted)" fontSize={11}>
                {d.getUTCFullYear()}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />
            <path d={model.p ?? undefined} fill="none" stroke="var(--cool)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={model.x(model.dates[model.peakI])} cy={model.y(model.peakV)} r={4} fill="var(--cool)" stroke="var(--surface)" strokeWidth={2} />
            <text
              x={Math.min(model.x(model.dates[model.peakI]), width - M.right - 40)}
              y={model.y(model.peakV) - 9}
              textAnchor="middle"
              fontSize={11.5}
              fontWeight={700}
              fill="var(--ink)"
            >
              {model.peakV.toFixed(1)}%
            </text>
            <rect
              x={M.left}
              y={M.top}
              width={Math.max(0, width - M.left - M.right)}
              height={H - M.top - M.bottom}
              fill="transparent"
              onPointerMove={(e) => {
                const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                const date = model.x.invert(e.clientX - rect.left);
                const i = Math.min(model.months.length - 1, Math.max(0, bisector((d: Date) => d).center(model.dates, date)));
                setTip({
                  x: model.x(model.dates[i]),
                  y: e.clientY - rect.top,
                  content: (
                    <>
                      <div className="tt-date">{ymLabel(model.months[i])}</div>
                      <TooltipRow color="var(--cool)" label="Share of all deaths" value={model.vals[i] != null ? `${model.vals[i]!.toFixed(2)}%` : "—"} />
                    </>
                  ),
                });
              }}
              onPointerLeave={() => setTip(null)}
            />
          </svg>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}

/* --------------------------------------------------------- drug mix panel */
function DrugMixPanel() {
  const data = useData();
  const { state } = useSelectedState();
  const { ref, width } = useMeasure();
  const KEYS = ["synthetic", "meth", "cocaine", "natural", "heroin", "methadone"];
  const PH = 84;
  const PM = { top: 26, bottom: 6, left: 4, right: 46 };

  const cols = width >= 700 ? 3 : width >= 440 ? 2 : 1;
  const pw = width ? (width - (cols - 1) * 14) / cols : 0;

  const model = useMemo(() => {
    if (!data || !pw) return null;
    const drugs = data.drugs.states[state];
    if (!drugs) return null;
    const months = data.drugs.months;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([PM.left, pw - PM.right]);
    const panels = KEYS.map((k) => {
      const s = drugs[k] ?? [];
      const peakV = max(s, (d) => d ?? 0) ?? 0;
      const y = scaleLinear().domain([0, Math.max(peakV, 10) * 1.1]).range([PH + PM.top - PM.bottom, PM.top]);
      const p = line<number>()
        .defined((i) => s[i] != null)
        .x((i) => x(dates[i]))
        .y((i) => y(s[i]!))
        .curve(curveMonotoneX)(months.map((_, i) => i));
      let lastI = s.length - 1;
      while (lastI > 0 && s[lastI] == null) lastI--;
      return { k, s, y, p, lastI };
    });
    return { panels, x, dates };
  }, [data, pw, state]);

  if (!data) return null;
  const name = data.states.states[state]?.name ?? state;

  return (
    <ChartFrame
      title={`${name}: what people are dying from`}
      infoText="12-month-ending deaths involving each drug class. Y-scales differ by panel; classes overlap and do not sum to the total. Gaps are periods that failed data-quality criteria."
      compact
    >
      <div ref={ref}>
        {model && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 14 }}>
            {model.panels.map((p) => (
              <svg
                key={p.k}
                width={pw}
                height={PH + PM.top}
                role="img"
                aria-label={`${DRUG_LABELS[p.k]} deaths in ${name}: latest ${p.s[p.lastI] != null ? fmtInt(p.s[p.lastI]!) : "unavailable"}.`}
              >
                <text x={0} y={12} fontSize={12} fontWeight={700} fill="var(--ink)">
                  {DRUG_LABELS[p.k]}
                </text>
                <line x1={PM.left} x2={pw - PM.right} y1={PH + PM.top - PM.bottom} y2={PH + PM.top - PM.bottom} stroke="var(--baseline)" />
                <path d={p.p ?? undefined} fill="none" stroke={DRUG_COLORS[p.k]} strokeWidth={1.8} strokeLinejoin="round" />
                {p.s[p.lastI] != null && (
                  <>
                    <circle cx={model.x(model.dates[p.lastI])} cy={p.y(p.s[p.lastI]!)} r={3} fill={DRUG_COLORS[p.k]} stroke="var(--surface)" strokeWidth={2} />
                    <text x={model.x(model.dates[p.lastI]) + 6} y={p.y(p.s[p.lastI]!)} dy="0.32em" fontSize={11} fontWeight={700} fill="var(--ink)">
                      {fmtCompact(p.s[p.lastI]!)}
                    </text>
                  </>
                )}
              </svg>
            ))}
          </div>
        )}
      </div>
    </ChartFrame>
  );
}
