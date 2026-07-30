"use client";

import { useMemo, useState } from "react";
import { bisector, curveMonotoneX, line, max, scaleLinear, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import ChartFrame from "@/components/ui/ChartFrame";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { DRUG_COLORS, DRUG_LABELS } from "@/lib/types";
import { fmtCompact, fmtInt, ymLabel, ymShort, ymToDate } from "@/lib/format";

const H = 440;
const M = { top: 16, right: 150, bottom: 30, left: 46 };
const KEYS = ["synthetic", "meth", "cocaine", "natural", "heroin", "methadone"];
// direct-label at most 4 series (the story series); legend + tooltip carry the rest
const LABELED = new Set(["synthetic", "meth", "cocaine", "heroin"]);

export default function DrugLines() {
  const data = useData();
  const { ref, width } = useMeasure();
  const [hover, setHover] = useState<number | null>(null);
  const [tip, setTip] = useState<TooltipState | null>(null);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const { months } = data.us;
    const drugs = data.us.drugs;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);
    const yMax = max(KEYS, (k) => max(drugs[k], (d) => d ?? 0) ?? 0) ?? 0;
    const y = scaleLinear().domain([0, yMax * 1.05]).range([H - M.bottom, M.top]);
    const gen = (k: string) =>
      line<number>()
        .defined((i) => drugs[k][i] != null)
        .x((i) => x(dates[i]))
        .y((i) => y(drugs[k][i]!))
        .curve(curveMonotoneX)(months.map((_, i) => i)) ?? undefined;

    // end labels with collision-resolved positions + leader lines
    const lastI = months.length - 1;
    const ends = KEYS.filter((k) => LABELED.has(k))
      .map((k) => ({ k, v: drugs[k][lastI] ?? 0, y0: y(drugs[k][lastI] ?? 0) }))
      .sort((a, b) => a.y0 - b.y0);
    const MIN_GAP = 15;
    for (let i = 1; i < ends.length; i++)
      if (ends[i].y0 - ends[i - 1].y0 < MIN_GAP) ends[i].y0 = ends[i - 1].y0 + MIN_GAP;
    return { months, drugs, dates, x, y, gen, ends, lastI };
  }, [data, width]);

  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (!model) return;
    const date = model.x.invert(clientX - rect.left);
    const i = Math.min(
      model.months.length - 1,
      Math.max(0, bisector((d: Date) => d).center(model.dates, date)),
    );
    setHover(i);
    setTip({
      x: model.x(model.dates[i]),
      y: clientY - rect.top,
      content: (
        <>
          <div className="tt-date">{ymLabel(model.months[i])}</div>
          {[...KEYS]
            .sort((a, b) => (model.drugs[b][i] ?? 0) - (model.drugs[a][i] ?? 0))
            .map((k) => (
              <TooltipRow
                key={k}
                color={DRUG_COLORS[k]}
                label={DRUG_LABELS[k]}
                value={model.drugs[k][i] != null ? fmtInt(model.drugs[k][i]!) : "—"}
              />
            ))}
        </>
      ),
    });
  };

  const table = () => {
    if (!data) return null;
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">12 mo. ending</th>
              {KEYS.map((k) => (
                <th key={k} scope="col">{DRUG_LABELS[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.us.months.map((m, i) => (
              <tr key={m}>
                <td>{ymShort(m)}</td>
                {KEYS.map((k) => (
                  <td key={k}>{data.us.drugs[k][i] != null ? fmtInt(data.us.drugs[k][i]!) : "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <ChartFrame
      title="Deaths by drug class, United States"
      subtitle="12-month-ending counts. Categories overlap — most deaths involve more than one drug, so classes do not sum to the total."
      table={table}
      source={
        <>
          <span>ICD-10: fentanyl & analogs T40.4 · meth T43.6 · cocaine T40.5 · Rx opioids T40.2 · heroin T40.1 · methadone T40.3</span>
          <a href="https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm">CDC VSRR</a>
        </>
      }
    >
      {/* legend — always present for ≥2 series */}
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12.5, color: "var(--ink-2)", fontFamily: "var(--sans)" }}>
        {KEYS.map((k) => (
          <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 14, borderTop: "2.5px solid", borderTopColor: DRUG_COLORS[k], borderRadius: 2 }} />
            {DRUG_LABELS[k]}
          </span>
        ))}
      </div>
      <div ref={ref}>
        {model && (
          <svg width={width} height={H} role="img" aria-label="Line chart of U.S. overdose deaths by drug class, 2015 to 2026.">
            {model.y.ticks(5).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11.5}>
                  {t === 0 ? "0" : `${t / 1000}k`}
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(2)!).map((d) => (
              <text key={+d} x={model.x(d)} y={H - M.bottom + 20} textAnchor="middle" fill="var(--muted)" fontSize={11.5}>
                {d.getUTCFullYear()}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />

            {KEYS.map((k) => (
              <path key={k} d={model.gen(k)} fill="none" stroke={DRUG_COLORS[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}

            {/* end labels with leader lines */}
            {model.ends.map(({ k, v, y0 }) => {
              const yLine = model.y(v);
              const xEnd = model.x(model.dates[model.lastI]);
              return (
                <g key={k}>
                  {Math.abs(y0 - yLine) > 2 && (
                    <line x1={xEnd + 3} x2={xEnd + 16} y1={yLine} y2={y0} stroke="var(--baseline)" strokeWidth={1} />
                  )}
                  <circle cx={xEnd} cy={yLine} r={3.5} fill={DRUG_COLORS[k]} stroke="var(--surface)" strokeWidth={2} />
                  <text x={xEnd + 20} y={y0} dy="0.32em" fontSize={12} fill="var(--ink)">
                    <tspan fontWeight={700}>{fmtCompact(v)}</tspan>
                    <tspan fill="var(--ink-2)"> {shortLabel(k)}</tspan>
                  </text>
                </g>
              );
            })}

            {hover != null && (
              <g pointerEvents="none">
                <line
                  x1={model.x(model.dates[hover])}
                  x2={model.x(model.dates[hover])}
                  y1={M.top}
                  y2={H - M.bottom}
                  stroke="var(--ink-2)"
                  strokeWidth={1}
                />
                {KEYS.map((k) =>
                  model.drugs[k][hover] != null ? (
                    <circle
                      key={k}
                      cx={model.x(model.dates[hover])}
                      cy={model.y(model.drugs[k][hover]!)}
                      r={3.5}
                      fill={DRUG_COLORS[k]}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                  ) : null,
                )}
              </g>
            )}

            <rect
              x={M.left}
              y={M.top}
              width={Math.max(0, width - M.left - M.right)}
              height={H - M.top - M.bottom}
              fill="transparent"
              onPointerMove={(e) => move(e.clientX, e.clientY, e.currentTarget.ownerSVGElement!.getBoundingClientRect())}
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

function shortLabel(k: string) {
  return { synthetic: "fentanyl", meth: "meth", cocaine: "cocaine", heroin: "heroin", natural: "Rx opioids", methadone: "methadone" }[k];
}
