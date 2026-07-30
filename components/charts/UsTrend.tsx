"use client";

import { useMemo, useState } from "react";
import { area, bisector, curveMonotoneX, line, max, scaleLinear, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import ChartFrame from "@/components/ui/ChartFrame";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { fmtInt, ymLabel, ymShort, ymToDate } from "@/lib/format";

const H = 470;
const M = { top: 56, right: 86, bottom: 30, left: 46 };

const ERAS = [
  { from: "2015-01", label: "Fentanyl's rise" },
  { from: "2020-03", label: "COVID surge" },
  { from: "2022-01", label: "Plateau & peak" },
  { from: "2023-07", label: "The reversal" },
];

export default function UsTrend() {
  const data = useData();
  const { ref, width } = useMeasure();
  const [hover, setHover] = useState<number | null>(null);
  const [tip, setTip] = useState<TooltipState | null>(null);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const { months, od, odPred } = data.us;
    const dates = months.map(ymToDate);
    const x = scaleUtc()
      .domain([dates[0], dates[dates.length - 1]])
      .range([M.left, width - M.right]);
    const y = scaleLinear()
      .domain([0, (max(odPred, (d) => d ?? 0) ?? 0) * 1.06])
      .range([H - M.bottom, M.top]);
    const lineGen = line<number>()
      .defined((i) => od[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(od[i]!))
      .curve(curveMonotoneX);
    const predGen = line<number>()
      .defined((i) => odPred[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(odPred[i]!))
      .curve(curveMonotoneX);
    const areaGen = area<number>()
      .defined((i) => od[i] != null)
      .x((i) => x(dates[i]))
      .y0(y(0))
      .y1((i) => y(od[i]!))
      .curve(curveMonotoneX);
    const idx = months.map((_, i) => i);
    const peakI = od.indexOf(max(od, (d) => d ?? 0) ?? 0);
    const lastI = months.length - 1;
    const notebookI = months.indexOf("2020-12");
    return { months, od, odPred, dates, x, y, lineGen, predGen, areaGen, idx, peakI, lastI, notebookI };
  }, [data, width]);

  const move = (clientX: number, clientY: number, rect: DOMRect) => {
    if (!model) return;
    const px = clientX - rect.left;
    const date = model.x.invert(px);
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
          <TooltipRow color="var(--accent)" label="Reported" value={fmtInt(model.od[i] ?? 0)} />
          <TooltipRow color="var(--muted)" label="Predicted" value={fmtInt(model.odPred[i] ?? 0)} />
        </>
      ),
    });
  };

  const clear = () => {
    setHover(null);
    setTip(null);
  };

  const table = () => {
    if (!data) return null;
    return (
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">12 months ending</th>
              <th scope="col">Reported deaths</th>
              <th scope="col">Predicted deaths</th>
            </tr>
          </thead>
          <tbody>
            {data.us.months.map((m, i) => (
              <tr key={m}>
                <td>{ymShort(m)}</td>
                <td>{data.us.od[i] != null ? fmtInt(data.us.od[i]!) : "—"}</td>
                <td>{data.us.odPred[i] != null ? fmtInt(data.us.odPred[i]!) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <ChartFrame
      title="Drug overdose deaths in the United States, 2015–2026"
      subtitle="Each point is the count of deaths in the 12 months ending that month — a rolling window, not a monthly total. Solid line: deaths reported so far. Dashed: predicted counts after adjusting for reporting lag."
      table={table}
      source={
        <>
          <span>
            Source: NCHS, National Vital Statistics System — Provisional Drug Overdose Death Counts
          </span>
          <a href="https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm">CDC VSRR</a>
        </>
      }
    >
      <div ref={ref}>
        {model && (
          <svg
            width={width}
            height={H}
            role="img"
            aria-label="Line chart of 12-month-ending drug overdose deaths in the United States from 2015 to 2026, peaking at 111,466 in June 2023 and falling to 67,531 by February 2026."
            tabIndex={0}
            onKeyDown={(e) => {
              if (!model) return;
              const cur = hover ?? model.lastI;
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                const i = Math.min(
                  model.months.length - 1,
                  Math.max(0, cur + (e.key === "ArrowLeft" ? -1 : 1)),
                );
                setHover(i);
                setTip({
                  x: model.x(model.dates[i]),
                  y: model.y(model.od[i] ?? 0),
                  content: (
                    <>
                      <div className="tt-date">{ymLabel(model.months[i])}</div>
                      <TooltipRow color="var(--accent)" label="Reported" value={fmtInt(model.od[i] ?? 0)} />
                      <TooltipRow color="var(--muted)" label="Predicted" value={fmtInt(model.odPred[i] ?? 0)} />
                    </>
                  ),
                });
              }
              if (e.key === "Escape") clear();
            }}
            onBlur={clear}
          >
            {/* gridlines + y ticks */}
            {model.y.ticks(5).map((t) => (
              <g key={t}>
                <line
                  className="gridline"
                  x1={M.left}
                  x2={width - M.right}
                  y1={model.y(t)}
                  y2={model.y(t)}
                />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11.5}>
                  {t === 0 ? "0" : `${t / 1000}k`}
                </text>
              </g>
            ))}

            {/* era boundaries + labels */}
            {ERAS.map((era, ei) => {
              const from = model.x(ymToDate(era.from));
              const to =
                ei < ERAS.length - 1
                  ? model.x(ymToDate(ERAS[ei + 1].from))
                  : width - M.right;
              return (
                <g key={era.from}>
                  {ei > 0 && (
                    <line x1={from} x2={from} y1={M.top - 26} y2={H - M.bottom} stroke="var(--baseline)" strokeWidth={1} />
                  )}
                  <text
                    x={(from + to) / 2}
                    y={M.top - 32}
                    textAnchor="middle"
                    fill="var(--ink-2)"
                    fontSize={11}
                    fontWeight={700}
                    letterSpacing="0.08em"
                    style={{ textTransform: "uppercase" }}
                  >
                    {(to - from) > 90 ? era.label : ""}
                  </text>
                </g>
              );
            })}

            {/* x axis */}
            {model.x.ticks(utcYear.every(1)!).map((d) => (
              <text
                key={+d}
                x={model.x(d)}
                y={H - M.bottom + 20}
                textAnchor="middle"
                fill="var(--muted)"
                fontSize={11.5}
              >
                {d.getUTCFullYear()}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />

            {/* marks */}
            <path d={model.areaGen(model.idx) ?? undefined} fill="var(--accent)" opacity={0.08} />
            <path
              d={model.predGen(model.idx) ?? undefined}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={1.5}
              strokeDasharray="3 4"
              opacity={0.75}
            />
            <path
              d={model.lineGen(model.idx) ?? undefined}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* provenance: where the 2021 notebook ended */}
            {model.notebookI >= 0 && (
              <g>
                <line
                  x1={model.x(model.dates[model.notebookI])}
                  x2={model.x(model.dates[model.notebookI])}
                  y1={model.y(model.od[model.notebookI] ?? 0)}
                  y2={H - M.bottom}
                  stroke="var(--surge)"
                  strokeWidth={1}
                  opacity={0.55}
                />
                <text
                  x={model.x(model.dates[model.notebookI]) + 5}
                  y={H - M.bottom - 22}
                  fill="var(--surge)"
                  fontSize={10.5}
                  fontWeight={600}
                >
                  2021 notebook
                </text>
                <text
                  x={model.x(model.dates[model.notebookI]) + 5}
                  y={H - M.bottom - 10}
                  fill="var(--surge)"
                  fontSize={10.5}
                  fontWeight={600}
                >
                  data ended here
                </text>
              </g>
            )}

            {/* peak annotation */}
            <g>
              <circle
                cx={model.x(model.dates[model.peakI])}
                cy={model.y(model.od[model.peakI]!)}
                r={4.5}
                fill="var(--accent)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
              <text
                x={model.x(model.dates[model.peakI])}
                y={model.y(model.od[model.peakI]!) - 24}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize={13}
                fontWeight={700}
              >
                {fmtInt(model.od[model.peakI]!)}
              </text>
              <text
                x={model.x(model.dates[model.peakI])}
                y={model.y(model.od[model.peakI]!) - 10}
                textAnchor="middle"
                fill="var(--ink-2)"
                fontSize={11}
              >
                peak · {ymShort(model.months[model.peakI])}
              </text>
            </g>

            {/* endpoint label */}
            <g>
              <circle
                cx={model.x(model.dates[model.lastI])}
                cy={model.y(model.od[model.lastI]!)}
                r={4.5}
                fill="var(--accent)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
              <text
                x={model.x(model.dates[model.lastI]) + 9}
                y={model.y(model.od[model.lastI]!) - 4}
                fill="var(--ink)"
                fontSize={13}
                fontWeight={700}
              >
                {fmtInt(model.od[model.lastI]!)}
              </text>
              <text
                x={model.x(model.dates[model.lastI]) + 9}
                y={model.y(model.od[model.lastI]!) + 10}
                fill="var(--ink-2)"
                fontSize={11}
              >
                {ymShort(model.months[model.lastI])}
              </text>
            </g>

            {/* crosshair */}
            {hover != null && (
              <g pointerEvents="none">
                <line
                  x1={model.x(model.dates[hover])}
                  x2={model.x(model.dates[hover])}
                  y1={M.top - 8}
                  y2={H - M.bottom}
                  stroke="var(--ink-2)"
                  strokeWidth={1}
                />
                <circle
                  cx={model.x(model.dates[hover])}
                  cy={model.y(model.od[hover] ?? 0)}
                  r={4.5}
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              </g>
            )}

            {/* hover capture */}
            <rect
              x={M.left}
              y={M.top - 26}
              width={Math.max(0, width - M.left - M.right)}
              height={H - M.bottom - M.top + 26}
              fill="transparent"
              onPointerMove={(e) => move(e.clientX, e.clientY, e.currentTarget.ownerSVGElement!.getBoundingClientRect())}
              onPointerLeave={clear}
            />
          </svg>
        )}
        <Tooltip tip={tip} width={width} />
      </div>
    </ChartFrame>
  );
}
