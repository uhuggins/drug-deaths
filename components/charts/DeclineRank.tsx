"use client";

import { useMemo, useState } from "react";
import { min, scaleLinear } from "d3";
import { useData } from "@/components/DataProvider";
import { useSelectedState } from "@/components/StateContext";
import ChartFrame from "@/components/ui/ChartFrame";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { fmtInt, fmtPct, ymShort } from "@/lib/format";

const ROW = 17;
const M = { top: 30, right: 120, bottom: 8, left: 150 };

export default function DeclineRank() {
  const data = useData();
  const { ref, width } = useMeasure();
  const { setState } = useSelectedState();
  const [tip, setTip] = useState<TooltipState | null>(null);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const rows = Object.entries(data.changes)
      .filter(([s, c]) => s !== "US" && c.fromPeakPct != null)
      .sort((a, b) => (a[1].fromPeakPct ?? 0) - (b[1].fromPeakPct ?? 0));
    const xMin = Math.min(-5, (min(rows, ([, c]) => c.fromPeakPct ?? 0) ?? -60) - 3);
    const x = scaleLinear().domain([xMin, 0]).range([M.left, width - M.right]);
    const H = M.top + rows.length * ROW + M.bottom;
    const usPct = data.changes.US?.fromPeakPct ?? null;
    return { rows, x, H, usPct };
  }, [data, width]);

  const backLabel = (backTo: string | null) =>
    backTo ? `back to ${backTo.slice(0, 4)} levels` : "below 2015 levels";

  const table = () => {
    if (!model || !data) return null;
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Peak (month)</th>
              <th scope="col">Latest 12 mo.</th>
              <th scope="col">From peak</th>
              <th scope="col">vs. prior year</th>
              <th scope="col">Current level last seen</th>
            </tr>
          </thead>
          <tbody>
            {model.rows.map(([s, c]) => (
              <tr key={s}>
                <td>{c.name}</td>
                <td>{c.peak != null ? `${fmtInt(c.peak)} (${c.peakYm ? ymShort(c.peakYm) : ""})` : "—"}</td>
                <td>{c.latest != null ? fmtInt(c.latest) : "—"}</td>
                <td>{c.fromPeakPct != null ? fmtPct(c.fromPeakPct) : "—"}</td>
                <td>{c.pctChange != null ? fmtPct(c.pctChange) : "—"}</td>
                <td>{c.backTo ? c.backTo.slice(0, 4) : "before 2015"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <ChartFrame
      title="How far each state has fallen from its own peak"
      subtitle="Percent below the state's highest-ever 12-month count, using delay-adjusted (predicted) values so recent under-reporting doesn't inflate declines. Dot color shows the current direction: blue states are still falling year-over-year; red states are rising again. † = fewer than ~250 deaths/year; treat percentages cautiously."
      table={table}
      source={
        <>
          <span>
            &ldquo;Back to&rdquo; = the most recent pre-peak month with a count at or below today&apos;s.
          </span>
        </>
      }
    >
      {/* legend */}
      <div style={{ display: "flex", gap: 18, fontSize: 12.5, fontFamily: "var(--sans)", color: "var(--ink-2)", marginBottom: 4 }}>
        <span><span style={{ color: "var(--cool)", fontSize: 15 }}>●</span> still falling year-over-year</span>
        <span><span style={{ color: "var(--surge)", fontSize: 15 }}>●</span> rising again</span>
      </div>
      <div ref={ref} style={{ position: "relative" }}>
        {model && (
          <svg width={width} height={model.H} role="img" aria-label="Dot plot ranking states by percent decline from their peak overdose death count.">
            {/* x axis + grid */}
            {model.x.ticks(6).map((t) => (
              <g key={t}>
                <line className="gridline" x1={model.x(t)} x2={model.x(t)} y1={M.top - 6} y2={model.H - M.bottom} />
                {(model.usPct == null || Math.abs(t - model.usPct) > 4) && (
                  <text x={model.x(t)} y={M.top - 12} textAnchor="middle" fill="var(--muted)" fontSize={11}>
                    {t}%
                  </text>
                )}
              </g>
            ))}

            {/* US reference */}
            {model.usPct != null && (
              <g>
                <line x1={model.x(model.usPct)} x2={model.x(model.usPct)} y1={M.top - 6} y2={model.H - M.bottom} stroke="var(--accent)" strokeWidth={1.5} />
                <text x={model.x(model.usPct)} y={M.top - 12} textAnchor="middle" fill="var(--accent)" fontSize={11} fontWeight={700} stroke="var(--surface)" strokeWidth={3} paintOrder="stroke">
                  U.S. {fmtPct(model.usPct, 0)}
                </text>
              </g>
            )}

            {model.rows.map(([s, c], i) => {
              const y = M.top + i * ROW + ROW / 2;
              const rising = (c.pctChange ?? 0) > 0;
              return (
                <g
                  key={s}
                  style={{ cursor: "pointer" }}
                  onClick={() => setState(s, true)}
                  onPointerMove={(ev) => {
                    const rootRect = (ev.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect();
                    setTip({
                      x: ev.clientX - rootRect.left,
                      y: ev.clientY - rootRect.top,
                      content: (
                        <>
                          <div className="tt-date">{c.name}</div>
                          <TooltipRow label="Peak" value={c.peak != null ? `${fmtInt(c.peak)} · ${c.peakYm ? ymShort(c.peakYm) : ""}` : "—"} />
                          <TooltipRow label="Latest 12 mo." value={c.latest != null ? fmtInt(c.latest) : "—"} />
                          <TooltipRow label="From peak" value={c.fromPeakPct != null ? fmtPct(c.fromPeakPct) : "—"} />
                          <TooltipRow label="vs. prior year" value={c.pctChange != null ? fmtPct(c.pctChange) : "—"} />
                        </>
                      ),
                    });
                  }}
                  onPointerLeave={() => setTip(null)}
                >
                  {/* row hit area */}
                  <rect x={0} y={M.top + i * ROW} width={width} height={ROW} fill="transparent" />
                  <text x={M.left - 10} y={y} dy="0.32em" textAnchor="end" fontSize={11.5} fill="var(--ink-2)">
                    {c.name}
                    {c.smallBase ? " †" : ""}
                  </text>
                  <line x1={model.x(0)} x2={model.x(c.fromPeakPct!)} y1={y} y2={y} stroke="var(--grid)" strokeWidth={1.5} />
                  <circle cx={model.x(c.fromPeakPct!)} cy={y} r={4.5} fill={rising ? "var(--surge)" : "var(--cool)"} stroke="var(--surface)" strokeWidth={2} />
                  <text x={width - M.right + 12} y={y} dy="0.32em" fontSize={10.5} fill="var(--muted)">
                    {backLabel(c.backTo)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}
