"use client";

import { useMemo, useState } from "react";
import { curveMonotoneX, extent, hsl, interpolateRgbBasis, line, max, scaleLinear, scaleUtc } from "d3";
import { useData } from "@/components/DataProvider";
import { useSelectedState } from "@/components/StateContext";
import ChartFrame from "@/components/ui/ChartFrame";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useCssVars } from "@/components/ui/useCssVars";
import { useMeasure } from "@/components/ui/useMeasure";
import { GRID, GRID_COLS, GRID_ROWS } from "@/lib/gridmap";
import { fmtCompact, fmtInt, fmtPct, fmtSigned, ymShort, ymToDate } from "@/lib/format";

type Mode = "pct" | "count" | "peak" | "trend";
const VARS = ["--surge", "--cool", "--surface", "--page", "--ink", "--accent", "--grid"];

export default function GridMap() {
  const data = useData();
  const { ref, width } = useMeasure();
  const { setState } = useSelectedState();
  const [mode, setMode] = useState<Mode>("pct");
  const [tip, setTip] = useState<TooltipState | null>(null);
  const css = useCssVars(VARS);

  const model = useMemo(() => {
    if (!data || !width || !css["--surge"]) return null;
    const w = Math.min(width, 980);
    const gap = 5;
    const tile = (w - (GRID_COLS - 1) * gap) / GRID_COLS;
    const H = GRID_ROWS * tile + (GRID_ROWS - 1) * gap + 8;

    const entries = Object.keys(GRID).map((s) => {
      const c = data.changes[s];
      const [row, col] = GRID[s];
      return { s, c, x: col * (tile + gap), y: row * (tile + gap) };
    });

    // diverging: cool (falling) <-> neutral <-> surge (rising)
    const neutral = css["--grid"];
    const divExtent = mode === "count"
      ? (max(entries, (e) => Math.abs(e.c?.countChange ?? 0)) ?? 1)
      : (max(entries, (e) => Math.abs(e.c?.pctChange ?? 0)) ?? 1);
    const divInterp = interpolateRgbBasis([css["--cool"], neutral, css["--surge"]]);
    const divScale = (v: number) => divInterp((v / divExtent + 1) / 2);

    // sequential: how far below peak (0 .. -60%) — deeper blue = bigger decline
    const peakExtent = extent(entries, (e) => e.c?.fromPeakPct ?? 0) as [number, number];
    const seqScale = scaleLinear<string>()
      .domain([peakExtent[1], peakExtent[0]])
      .range([neutral, css["--cool"]]);

    // sparklines for trend mode
    const months = data.states.months;
    const dates = months.map(ymToDate);
    const sx = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([6, tile - 6]);
    const sparks: Record<string, { path: string; peakX: number; peakY: number }> = {};
    for (const e of entries) {
      const od = data.states.states[e.s]?.od ?? [];
      const m = max(od, (d) => d ?? 0) ?? 1;
      const sy = scaleLinear().domain([0, m]).range([tile - 8, tile * 0.34]);
      const p = line<number>()
        .defined((i) => od[i] != null)
        .x((i) => sx(dates[i]))
        .y((i) => sy(od[i]!))
        .curve(curveMonotoneX)(months.map((_, i) => i));
      const peakI = od.indexOf(m);
      sparks[e.s] = { path: p ?? "", peakX: sx(dates[peakI]), peakY: sy(m) };
    }

    return { w, H, tile, entries, divScale, seqScale, sparks };
  }, [data, width, mode, css]);

  const fillFor = (e: { c: { pctChange: number | null; countChange: number | null; fromPeakPct: number | null } | undefined }) => {
    if (!model || !e.c) return "var(--page)";
    if (mode === "pct") return e.c.pctChange == null ? "var(--page)" : model.divScale(e.c.pctChange);
    if (mode === "count") return e.c.countChange == null ? "var(--page)" : model.divScale(e.c.countChange);
    if (mode === "peak") return e.c.fromPeakPct == null ? "var(--page)" : model.seqScale(e.c.fromPeakPct);
    return "var(--surface)";
  };

  const textFor = (fill: string) => {
    if (fill.startsWith("var(")) return "var(--ink)";
    return hsl(fill).l > 0.55 ? "#14141c" : "#ffffff";
  };

  const meta = data?.meta;

  const table = () => {
    if (!data) return null;
    const rows = Object.keys(GRID).sort();
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Latest 12 mo.</th>
              <th scope="col">Change vs. prior yr</th>
              <th scope="col">% change</th>
              <th scope="col">Peak</th>
              <th scope="col">From peak</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const c = data.changes[s];
              return (
                <tr key={s}>
                  <td>{c?.name ?? s}</td>
                  <td>{c?.latest != null ? fmtInt(c.latest) : "—"}</td>
                  <td>{c?.countChange != null ? fmtSigned(c.countChange) : "—"}</td>
                  <td>{c?.pctChange != null ? fmtPct(c.pctChange) : "—"}</td>
                  <td>{c?.peak != null ? `${fmtInt(c.peak)} (${c.peakYm ? ymShort(c.peakYm) : ""})` : "—"}</td>
                  <td>{c?.fromPeakPct != null ? fmtPct(c.fromPeakPct) : "—"}</td>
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
      title="The reversal, state by state"
      subtitle={
        meta
          ? `12 months ending ${ymShort(meta.dataThrough)} compared with the 12 months ending ${ymShort(meta.priorPeriod)} (predicted counts). Blue tiles are falling; red tiles are rising. Click a tile to open that state below.`
          : ""
      }
      controls={
        <div className="seg" role="group" aria-label="Map metric">
          {([
            ["pct", "% change"],
            ["count", "Count change"],
            ["peak", "From peak"],
            ["trend", "Trend"],
          ] as [Mode, string][]).map(([m, label]) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {label}
            </button>
          ))}
        </div>
      }
      table={table}
      source={
        <>
          <span>
            Tile map after the 2021 notebook&apos;s GridMap. NYC is reported separately from New York State in NVSS.
          </span>
          <a href="https://observablehq.com/@uma/drug-deaths">original</a>
        </>
      }
    >
      <div ref={ref} style={{ position: "relative" }}>
        {model && data && (
          <svg width={model.w} height={model.H} role="img" aria-label="Tile grid map of U.S. states showing change in drug overdose deaths.">
            {model.entries.map((e) => {
              const fill = fillFor(e);
              const ink = textFor(fill);
              const c = e.c;
              const value =
                mode === "pct" ? (c?.pctChange != null ? fmtPct(c.pctChange, 0) : "n/a")
                : mode === "count" ? (c?.countChange != null ? fmtSigned(c.countChange) : "n/a")
                : mode === "peak" ? (c?.fromPeakPct != null ? fmtPct(c.fromPeakPct, 0) : "n/a")
                : "";
              return (
                <g
                  key={e.s}
                  transform={`translate(${e.x},${e.y})`}
                  style={{ cursor: "pointer" }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${c?.name ?? e.s}: ${value || "trend"} — open in explorer`}
                  onClick={() => setState(e.s, true)}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter" || ev.key === " ") {
                      ev.preventDefault();
                      setState(e.s, true);
                    }
                  }}
                  onPointerMove={(ev) => {
                    const rootRect = (ev.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect();
                    setTip({
                      x: ev.clientX - rootRect.left,
                      y: ev.clientY - rootRect.top,
                      content: (
                        <>
                          <div className="tt-date">
                            {c?.name ?? e.s}
                            {c?.smallBase ? " † (small counts)" : ""}
                          </div>
                          <TooltipRow label="Latest 12 mo." value={c?.latest != null ? fmtInt(c.latest) : "—"} />
                          <TooltipRow label="vs. prior year" value={c?.pctChange != null ? `${fmtPct(c.pctChange)} (${fmtSigned(c.countChange ?? 0)})` : "—"} />
                          <TooltipRow label="From peak" value={c?.fromPeakPct != null ? fmtPct(c.fromPeakPct) : "—"} />
                          {c?.peakYm && <TooltipRow label="Peaked" value={ymShort(c.peakYm)} />}
                        </>
                      ),
                    });
                  }}
                  onPointerLeave={() => setTip(null)}
                >
                  <rect
                    width={model.tile}
                    height={model.tile}
                    rx={7}
                    fill={fill}
                    stroke="var(--border)"
                    strokeWidth={1}
                  />
                  {mode === "trend" ? (
                    <>
                      <text x={7} y={16} fontSize={11.5} fontWeight={700} fill="var(--ink)">
                        {e.s}
                      </text>
                      <path d={model.sparks[e.s]?.path} fill="none" stroke="var(--accent)" strokeWidth={1.6} />
                      <circle cx={model.sparks[e.s]?.peakX} cy={model.sparks[e.s]?.peakY} r={2.2} fill="var(--surge)" />
                    </>
                  ) : (
                    <>
                      <text
                        x={model.tile / 2}
                        y={model.tile / 2 - 4}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={700}
                        fill={ink}
                      >
                        {e.s}
                      </text>
                      <text
                        x={model.tile / 2}
                        y={model.tile / 2 + 12}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={500}
                        fill={ink}
                        opacity={0.85}
                      >
                        {value}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        <Tooltip tip={tip} width={model?.w ?? 0} />
      </div>
    </ChartFrame>
  );
}
