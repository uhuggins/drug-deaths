"use client";

import { RefObject, useMemo, useState } from "react";
import { curveMonotoneX, line, max, scaleLinear, scalePoint } from "d3";
import { useData } from "@/components/DataProvider";
import { useSelectedState } from "@/components/StateContext";
import ChartFrame from "@/components/ui/ChartFrame";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { fmtCompact, fmtInt, fmtPct } from "@/lib/format";

type Mode = "bars" | "traces";
const CLAMP = 40; // % — shared scale cap for the bar panels
const TRACE_SLOTS = ["var(--ink-2)", "var(--surge)", "var(--accent)", "var(--cool)"];
const ALL_YEARS = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const DEFAULT_TRACE_YEARS = [2019, 2020, 2024, 2025];
const COLLAPSED_ROWS = 2;

/**
 * Small multiples of every jurisdiction, geofacet-style: isolate calendar
 * years and compare percent changes. All values are predicted (delay-adjusted)
 * counts.
 */
export default function StateYearGrid() {
  const data = useData();
  const { ref, width } = useMeasure();
  const { setState } = useSelectedState();
  const [mode, setMode] = useState<Mode>("bars");
  const [years, setYears] = useState<number[]>(DEFAULT_TRACE_YEARS);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [expanded, setExpanded] = useState(false);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const months = data.states.months;
    const latestYm = data.meta.dataThrough;
    const codes = ["US", ...Object.keys(data.states.states).filter((s) => s !== "US")
      .sort((a, b) => data.states.states[a].name.localeCompare(data.states.states[b].name))];

    // December-ending value per calendar year (predicted) → YoY % per year
    const decIdx: Record<number, number> = {};
    for (const y of ALL_YEARS) {
      const i = months.indexOf(`${y}-12`);
      if (i >= 0) decIdx[y] = i;
    }
    const barYears = ALL_YEARS.filter((y) => decIdx[y] != null && decIdx[y - 1] != null);
    const panels = codes.map((s) => {
      const st = data.states.states[s];
      const bars = barYears.map((y) => {
        const cur = st.odPred[decIdx[y]];
        const prev = st.odPred[decIdx[y - 1]];
        return {
          year: y,
          cur,
          prev,
          pct: cur != null && prev ? ((cur - prev) / prev) * 100 : null,
        };
      });
      const traces = years
        .slice()
        .sort()
        .map((y, yi) => {
          const vals: (number | null)[] = Array(12).fill(null);
          months.forEach((m, i) => {
            if (+m.slice(0, 4) === y) vals[+m.slice(5, 7) - 1] = st.odPred[i];
          });
          return { year: y, vals, color: TRACE_SLOTS[yi] };
        });
      return { s, name: st.name, small: data.changes[s]?.smallBase, latestYoY: data.changes[s]?.pctChange ?? null, bars, traces };
    });
    return { panels, barYears, latestYm };
  }, [data, width, years]);

  const cols = width >= 1000 ? 6 : width >= 800 ? 5 : width >= 620 ? 4 : width >= 460 ? 3 : 2;
  const pw = width ? (width - (cols - 1) * 12) / cols : 0;
  const PH = 96;
  const HEAD = 34;
  const collapsedCount = cols * COLLAPSED_ROWS;
  const shown = model && !expanded ? model.panels.slice(0, collapsedCount) : model?.panels;
  const hiddenCount = model ? model.panels.length - collapsedCount : 0;

  const toggleYear = (y: number) =>
    setYears((cur) => {
      if (cur.includes(y)) return cur.length > 1 ? cur.filter((v) => v !== y) : cur;
      if (cur.length >= 4) return cur; // 4 color slots — hard cap
      return [...cur, y];
    });

  const table = () => {
    if (!model) return null;
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Jurisdiction</th>
              {model.barYears.map((y) => (
                <th key={y} scope="col">{y}</th>
              ))}
              <th scope="col">Last 12 mo.</th>
            </tr>
          </thead>
          <tbody>
            {model.panels.map((p) => (
              <tr key={p.s}>
                <td>{p.name}{p.small ? " †" : ""}</td>
                {p.bars.map((b) => (
                  <td key={b.year}>{b.pct != null ? fmtPct(b.pct) : "—"}</td>
                ))}
                <td>{p.latestYoY != null ? fmtPct(p.latestYoY) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <ChartFrame
      title="Every state, year by year"
      infoText={
        mode === "bars"
          ? "Year-over-year percent change in each calendar year (December-ending 12-month counts, delay-adjusted). Red bars up, blue bars down; the shared scale is capped at ±40% — capped bars carry a notch."
          : "12-month-ending counts by calendar month for the years you select (up to four). Y-scales differ by state."
      }
      controls={
        <>
          <div className="seg" role="group" aria-label="Panel type">
            <button aria-pressed={mode === "bars"} onClick={() => setMode("bars")}>Annual % change</button>
            <button aria-pressed={mode === "traces"} onClick={() => setMode("traces")}>Year traces</button>
          </div>
          {mode === "traces" && (
            <div role="group" aria-label="Years shown" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {ALL_YEARS.map((y) => (
                <button
                  key={y}
                  className="btn"
                  aria-pressed={years.includes(y)}
                  onClick={() => toggleYear(y)}
                  title={years.length >= 4 && !years.includes(y) ? "Four years max — deselect one first" : undefined}
                >
                  {String(y).slice(2)}
                </button>
              ))}
            </div>
          )}
        </>
      }
      table={table}
      source={
        <span>
          † fewer than ~250 deaths/year — percent changes are volatile. Click a panel to open that
          state below. 2026 traces are partial (through Feb).
        </span>
      }
    >
      {mode === "traces" && model && (
        <div style={{ display: "flex", gap: 14, fontSize: 12.5, fontFamily: "var(--sans)", color: "var(--ink-2)", marginBottom: 8 }}>
          {model.panels[0].traces.map((t) => (
            <span key={t.year} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 14, borderTop: "2.5px solid", borderTopColor: t.color, borderRadius: 2 }} />
              <b style={{ color: "var(--ink)" }}>{t.year}</b>
            </span>
          ))}
        </div>
      )}
      <div ref={ref} style={{ position: "relative" }}>
        {model && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12 }}>
            {shown!.map((p) => (
              <StatePanel
                key={p.s}
                panel={p}
                mode={mode}
                w={pw}
                ph={PH}
                head={HEAD}
                barYears={model.barYears}
                onOpen={() => setState(p.s, true)}
                setTip={setTip}
                rootRef={ref}
              />
            ))}
          </div>
        )}
        {model && hiddenCount > 0 && (
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button className="btn" onClick={() => setExpanded((e) => !e)}>
              {expanded ? "Show fewer states" : `Show all ${model.panels.length} states (+${hiddenCount})`}
            </button>
          </div>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}

interface Panel {
  s: string;
  name: string;
  small: boolean | undefined;
  latestYoY: number | null;
  bars: { year: number; cur: number | null; prev: number | null; pct: number | null }[];
  traces: { year: number; vals: (number | null)[]; color: string }[];
}

function StatePanel({
  panel: p,
  mode,
  w,
  ph,
  head,
  barYears,
  onOpen,
  setTip,
  rootRef,
}: {
  panel: Panel;
  mode: Mode;
  w: number;
  ph: number;
  head: number;
  barYears: number[];
  onOpen: () => void;
  setTip: (t: TooltipState | null) => void;
  rootRef: RefObject<HTMLDivElement | null>;
}) {
  const H = ph + head;
  const M = { left: 4, right: 4, top: head, bottom: 12 };

  const showTip = (ev: React.PointerEvent, content: React.ReactNode) => {
    const base = rootRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
    setTip({ x: ev.clientX - base.left, y: ev.clientY - base.top, content });
  };

  return (
    <div style={{ position: "relative" }}>
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={`${p.name}: latest year-over-year change ${p.latestYoY != null ? fmtPct(p.latestYoY) : "unavailable"}.`}
        style={{ cursor: "pointer" }}
        onClick={onOpen}
        onPointerLeave={() => setTip(null)}
      >
        <text x={0} y={12} fontSize={11.5} fontWeight={700} fill="var(--ink)">
          {p.name.length > 16 ? p.s : p.name}
          {p.small ? " †" : ""}
        </text>
        <text x={0} y={26} fontSize={10.5} fontWeight={600} fill={p.latestYoY != null && p.latestYoY > 0 ? "var(--delta-bad)" : "var(--delta-good)"}>
          {p.latestYoY != null ? `${fmtPct(p.latestYoY)} last 12 mo.` : ""}
        </text>

        {mode === "bars" ? (
          <BarStrip p={p} w={w} H={H} M={M} barYears={barYears} showTip={showTip} />
        ) : (
          <TraceStrip p={p} w={w} H={H} M={M} showTip={showTip} />
        )}
      </svg>
    </div>
  );
}

function BarStrip({
  p, w, H, M, barYears, showTip,
}: {
  p: Panel; w: number; H: number;
  M: { left: number; right: number; top: number; bottom: number };
  barYears: number[];
  showTip: (ev: React.PointerEvent, c: React.ReactNode) => void;
}) {
  const x = scalePoint<number>().domain(barYears).range([M.left + 8, w - M.right - 8]).padding(0.5);
  const y = scaleLinear().domain([-CLAMP, CLAMP]).range([H - M.bottom, M.top]).clamp(true);
  const bw = Math.max(4, Math.min(10, (w - M.left - M.right) / barYears.length - 3));

  return (
    <>
      <line x1={M.left} x2={w - M.right} y1={y(0)} y2={y(0)} stroke="var(--baseline)" />
      {p.bars.map((b) => {
        if (b.pct == null) return null;
        const clamped = Math.abs(b.pct) > CLAMP;
        const y0 = y(0);
        const y1 = y(b.pct);
        return (
          <g key={b.year}>
            <rect
              x={x(b.year)! - bw / 2}
              y={Math.min(y0, y1)}
              width={bw}
              height={Math.max(1, Math.abs(y1 - y0))}
              rx={2}
              fill={b.pct > 0 ? "var(--surge)" : "var(--cool)"}
            />
            {clamped && (
              <rect
                x={x(b.year)! - bw / 2}
                y={b.pct > 0 ? y1 + 2 : y1 - 4}
                width={bw}
                height={2}
                fill="var(--surface)"
              />
            )}
            {/* oversized hit target */}
            <rect
              x={x(b.year)! - bw / 2 - 3}
              y={M.top}
              width={bw + 6}
              height={H - M.top - M.bottom}
              fill="transparent"
              onPointerMove={(ev) =>
                showTip(ev, (
                  <>
                    <div className="tt-date">{p.name} · {b.year}</div>
                    <TooltipRow label="vs. prior year" value={fmtPct(b.pct!)} />
                    <TooltipRow label={`Dec ${b.year} count`} value={b.cur != null ? fmtInt(b.cur) : "—"} />
                    <TooltipRow label={`Dec ${b.year - 1} count`} value={b.prev != null ? fmtInt(b.prev) : "—"} />
                  </>
                ))
              }
            />
          </g>
        );
      })}
      <text x={M.left} y={H - 2} fontSize={9.5} fill="var(--muted)">{`'${String(barYears[0]).slice(2)}`}</text>
      <text x={w - M.right} y={H - 2} fontSize={9.5} fill="var(--muted)" textAnchor="end">{`'${String(barYears[barYears.length - 1]).slice(2)}`}</text>
    </>
  );
}

function TraceStrip({
  p, w, H, M, showTip,
}: {
  p: Panel; w: number; H: number;
  M: { left: number; right: number; top: number; bottom: number };
  showTip: (ev: React.PointerEvent, c: React.ReactNode) => void;
}) {
  const x = scalePoint<number>().domain([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).range([M.left + 2, w - M.right - 2]);
  const allVals = p.traces.flatMap((t) => t.vals).filter((v): v is number => v != null);
  const hi = max(allVals) ?? 10;
  const lo = Math.min(...(allVals.length ? allVals : [0]));
  const pad = (hi - lo) * 0.12 || 5;
  const y = scaleLinear().domain([Math.max(0, lo - pad), hi + pad]).range([H - M.bottom, M.top]);

  return (
    <>
      <line x1={M.left} x2={w - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />
      {p.traces.map((t) => {
        const path = line<number>()
          .defined((i) => t.vals[i] != null)
          .x((i) => x(i)!)
          .y((i) => y(t.vals[i]!))
          .curve(curveMonotoneX)([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
        return <path key={t.year} d={path ?? undefined} fill="none" stroke={t.color} strokeWidth={1.7} strokeLinejoin="round" />;
      })}
      <rect
        x={M.left}
        y={M.top}
        width={Math.max(0, w - M.left - M.right)}
        height={H - M.top - M.bottom}
        fill="transparent"
        onPointerMove={(ev) => {
          const rect = (ev.currentTarget as SVGRectElement).getBoundingClientRect();
          const step = x.step();
          const i = Math.min(11, Math.max(0, Math.round((ev.clientX - rect.left - M.left) / step)));
          showTip(ev, (
            <>
              <div className="tt-date">
                {p.name} · {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i]}
              </div>
              {p.traces.map((t) => (
                <TooltipRow key={t.year} color={t.color} label={String(t.year)} value={t.vals[i] != null ? fmtCompact(t.vals[i]!) : "—"} />
              ))}
            </>
          ));
        }}
      />
      <text x={M.left} y={H - 2} fontSize={9.5} fill="var(--muted)">J</text>
      <text x={w - M.right} y={H - 2} fontSize={9.5} fill="var(--muted)" textAnchor="end">D</text>
    </>
  );
}
