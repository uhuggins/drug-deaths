"use client";

import { useMemo, useState } from "react";
import { bisector, curveMonotoneX, line, max, min, scaleLog, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import { useSelectedState } from "@/components/StateContext";
import ChartFrame from "@/components/ui/ChartFrame";
import { useMeasure } from "@/components/ui/useMeasure";
import { fmtInt, ymShort, ymToDate } from "@/lib/format";

const H = 560;
const M = { top: 34, right: 60, bottom: 30, left: 52 };

/**
 * Replication of the notebook's D3 index chart: every jurisdiction's deaths
 * relative to a movable reference month. In log space, re-indexing is a pure
 * vertical translation — the original's transform trick, kept intact.
 */
export default function IndexChart() {
  const data = useData();
  const { ref, width } = useMeasure();
  const { setState } = useSelectedState();
  const [refI, setRefI] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [hoverKey, setHoverKey] = useState<string | null>(null);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const months = data.states.months;
    const dates = months.map(ymToDate);
    const keys = Object.keys(data.states.states).filter((s) => s !== "US");
    keys.push("US"); // drawn last, on top
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);

    let k = 1;
    const series: Record<string, { vals: (number | null)[]; base: number }> = {};
    for (const s of keys) {
      const vals = data.states.states[s].od;
      const pos = vals.filter((v): v is number => v != null && v > 0);
      if (!pos.length) continue;
      const ratio = (max(pos) ?? 1) / (min(pos) ?? 1);
      if (ratio > k) k = ratio;
      series[s] = { vals, base: pos[0] };
    }
    // cap the domain so one tiny-count outlier state doesn't waste the frame;
    // clamp() flattens that line at the edge instead of clipping it away
    const kc = Math.min(k, 4.5);
    const y = scaleLog().domain([1 / kc, kc]).rangeRound([H - M.bottom, M.top]).clamp(true);

    // path drawn once, normalized to the first value; re-indexing = translate
    const paths: Record<string, string> = {};
    for (const s of Object.keys(series)) {
      const { vals, base } = series[s];
      const p = line<number>()
        .defined((i) => vals[i] != null && vals[i]! > 0)
        .x((i) => x(dates[i]))
        .y((i) => y(vals[i]! / base))
        .curve(curveMonotoneX)(months.map((_, i) => i));
      if (p) paths[s] = p;
    }
    const defaultRef = months.indexOf("2023-06");
    return { months, dates, keys: Object.keys(series), series, paths, x, y, defaultRef };
  }, [data, width]);

  const activeRef = refI ?? model?.defaultRef ?? 0;

  const shiftFor = (s: string) => {
    if (!model) return 0;
    const { vals, base } = model.series[s];
    // nearest non-null value at/before the reference month
    let i = activeRef;
    while (i > 0 && (vals[i] == null || vals[i] === 0)) i--;
    const v = vals[i];
    if (v == null || v === 0) return 0;
    return model.y(1) - model.y(v / base);
  };

  const table = () => {
    if (!data || !model) return null;
    const refYm = model.months[activeRef];
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Jurisdiction</th>
              <th scope="col">{ymShort(refYm)} (reference)</th>
              <th scope="col">Latest</th>
              <th scope="col">Latest ÷ reference</th>
            </tr>
          </thead>
          <tbody>
            {model.keys.map((s) => {
              const { vals } = model.series[s];
              const refV = vals[activeRef];
              const lastV = vals[vals.length - 1];
              return (
                <tr key={s}>
                  <td>{data.states.states[s].name}</td>
                  <td>{refV != null ? fmtInt(refV) : "—"}</td>
                  <td>{lastV != null ? fmtInt(lastV) : "—"}</td>
                  <td>{refV && lastV ? `${(lastV / refV).toFixed(2)}×` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <ChartFrame
      title="Every state, indexed to a month you choose"
      subtitle="Each line is a jurisdiction's 12-month-ending death count relative to the reference month (=1.0×). Move your pointer to re-index; click to freeze; click a line to open that state below. Log scale."
      table={table}
      source={
        <>
          <span>A modernized replication of the original notebook&apos;s index chart (after Mike Bostock&apos;s Index Chart).</span>
          <a href="https://observablehq.com/@uma/drug-deaths">original</a>
        </>
      }
    >
      <div ref={ref}>
        {model && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label="Index chart of every jurisdiction's overdose deaths relative to a movable reference month."
            style={{ cursor: locked ? "pointer" : "crosshair" }}
            onPointerMove={(e) => {
              if (locked) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const date = model.x.invert(e.clientX - rect.left);
              setRefI(
                Math.min(
                  model.months.length - 1,
                  Math.max(0, bisector((d: Date) => d).center(model.dates, date)),
                ),
              );
            }}
            onClick={() => setLocked((l) => !l)}
          >
            {/* log ticks */}
            {[0.25, 0.5, 1, 2, 4].map((t) => (
              <g key={t}>
                <line
                  className="gridline"
                  x1={M.left}
                  x2={width - M.right}
                  y1={model.y(t)}
                  y2={model.y(t)}
                  strokeWidth={t === 1 ? 1.5 : 1}
                  stroke={t === 1 ? "var(--baseline)" : "var(--grid)"}
                />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11.5}>
                  {t}×
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(1)!).map((d) => (
              <text key={+d} x={model.x(d)} y={H - M.bottom + 20} textAnchor="middle" fill="var(--muted)" fontSize={11.5}>
                {d.getUTCFullYear()}
              </text>
            ))}

            {/* context lines + hover targets */}
            {model.keys.map((s) => {
              const isUS = s === "US";
              const isHover = hoverKey === s;
              return (
                <g key={s} transform={`translate(0,${shiftFor(s)})`}>
                  <path
                    d={model.paths[s]}
                    fill="none"
                    stroke={isUS ? "var(--accent)" : isHover ? "var(--ink)" : "var(--context-line)"}
                    strokeWidth={isUS ? 2.5 : isHover ? 2 : 1.2}
                    strokeLinejoin="round"
                  />
                  {/* fat invisible hit target */}
                  {!isUS && (
                    <path
                      d={model.paths[s]}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={11}
                      style={{ cursor: "pointer" }}
                      onPointerEnter={() => setHoverKey(s)}
                      onPointerLeave={() => setHoverKey(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setState(s, true);
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* end labels for US + hovered state */}
            {["US", hoverKey].map((s) => {
              if (!s || !model.series[s]) return null;
              const { vals, base } = model.series[s];
              let li = vals.length - 1;
              while (li > 0 && vals[li] == null) li--;
              const yEnd = model.y(vals[li]! / base) + shiftFor(s);
              return (
                <text
                  key={s}
                  x={model.x(model.dates[li]) + 6}
                  y={yEnd}
                  dy="0.32em"
                  fontSize={11.5}
                  fontWeight={700}
                  fill={s === "US" ? "var(--accent)" : "var(--ink)"}
                  stroke="var(--surface)"
                  strokeWidth={4}
                  paintOrder="stroke"
                >
                  {s}
                </text>
              );
            })}

            {/* reference rule */}
            <g pointerEvents="none">
              <line
                x1={model.x(model.dates[activeRef])}
                x2={model.x(model.dates[activeRef])}
                y1={M.top - 14}
                y2={H - M.bottom}
                stroke="var(--ink)"
                strokeWidth={1}
              />
              <text
                x={model.x(model.dates[activeRef])}
                y={M.top - 20}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={700}
                fill="var(--ink)"
              >
                {ymShort(model.months[activeRef])} = 1.0× {locked ? "· frozen" : ""}
              </text>
            </g>

            {/* hovered state readout */}
            {hoverKey && data && (
              <text x={M.left + 4} y={M.top - 20} fontSize={12} fontWeight={700} fill="var(--ink)">
                {data.states.states[hoverKey].name}
              </text>
            )}
          </svg>
        )}
      </div>
    </ChartFrame>
  );
}
