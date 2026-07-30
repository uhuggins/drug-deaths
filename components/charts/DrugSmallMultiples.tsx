"use client";

import { useMemo, useState } from "react";
import { area, bisector, curveMonotoneX, line, max, scaleLinear, scaleUtc } from "d3";
import { useData } from "@/components/DataProvider";
import Tooltip, { TooltipRow, TooltipState } from "@/components/ui/Tooltip";
import { useMeasure } from "@/components/ui/useMeasure";
import { DRUG_COLORS, DRUG_LABELS } from "@/lib/types";
import { fmtCompact, fmtInt, fmtPct, ymLabel, ymShort, ymToDate } from "@/lib/format";

const KEYS = ["synthetic", "meth", "cocaine", "natural", "heroin", "methadone"];
const PH = 150; // panel plot height
const PM = { top: 34, right: 12, bottom: 20, left: 12 };

export default function DrugSmallMultiples() {
  const data = useData();
  const { ref, width } = useMeasure();
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [hover, setHover] = useState<{ k: string; i: number } | null>(null);

  const cols = width >= 760 ? 3 : width >= 480 ? 2 : 1;
  const pw = width ? (width - (cols - 1) * 16) / cols : 0;

  const model = useMemo(() => {
    if (!data || !pw) return null;
    const { months } = data.us;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([PM.left, pw - PM.right]);
    const panels = KEYS.map((k) => {
      const s = data.us.drugs[k];
      const peakV = max(s, (d) => d ?? 0) ?? 0;
      const peakI = s.indexOf(peakV);
      const lastI = s.length - 1;
      const y = scaleLinear().domain([0, peakV * 1.12]).range([PH + PM.top - PM.bottom, PM.top]);
      const idx = months.map((_, i) => i);
      const path = line<number>()
        .defined((i) => s[i] != null)
        .x((i) => x(dates[i]))
        .y((i) => y(s[i]!))
        .curve(curveMonotoneX)(idx);
      const fill = area<number>()
        .defined((i) => s[i] != null)
        .x((i) => x(dates[i]))
        .y0(y(0))
        .y1((i) => y(s[i]!))
        .curve(curveMonotoneX)(idx);
      const change = peakV ? ((s[lastI] ?? 0) - peakV) / peakV * 100 : 0;
      return { k, s, y, path, fill, peakI, peakV, lastI, change };
    });
    return { months, dates, x, panels };
  }, [data, pw]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {model && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 16 }}>
          {model.panels.map((p) => {
            const H = PH + PM.top;
            return (
              <div key={p.k} style={{ position: "relative" }}>
                <svg
                  width={pw}
                  height={H}
                  role="img"
                  aria-label={`${DRUG_LABELS[p.k]}: peaked at ${fmtInt(p.peakV)}, now ${fmtInt(p.s[p.lastI] ?? 0)} (${fmtPct(p.change)} from peak).`}
                >
                  <text x={0} y={13} fontSize={12.5} fontWeight={700} fill="var(--ink)">
                    {DRUG_LABELS[p.k]}
                  </text>
                  <text x={0} y={28} fontSize={11.5} fill={p.change < 0 ? "var(--delta-good)" : "var(--delta-bad)"} fontWeight={600}>
                    {fmtPct(p.change, 0)} from peak
                  </text>
                  <path d={p.fill ?? undefined} fill={DRUG_COLORS[p.k]} opacity={0.09} />
                  <path d={p.path ?? undefined} fill="none" stroke={DRUG_COLORS[p.k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  <line x1={PM.left} x2={pw - PM.right} y1={PH + PM.top - PM.bottom} y2={PH + PM.top - PM.bottom} stroke="var(--baseline)" />
                  <text x={PM.left} y={H - 4} fontSize={10.5} fill="var(--muted)">2015</text>
                  <text x={pw - PM.right} y={H - 4} fontSize={10.5} fill="var(--muted)" textAnchor="end">'26</text>

                  {/* peak marker */}
                  <circle cx={model.x(model.dates[p.peakI])} cy={p.y(p.peakV)} r={3.5} fill={DRUG_COLORS[p.k]} stroke="var(--surface)" strokeWidth={2} />
                  <text
                    x={Math.min(model.x(model.dates[p.peakI]), pw - 60)}
                    y={p.y(p.peakV) - 7}
                    fontSize={11}
                    fill="var(--ink-2)"
                    textAnchor="middle"
                  >
                    {fmtCompact(p.peakV)} · {ymShort(model.months[p.peakI]).replace(" 20", " '")}
                  </text>

                  {/* hover crosshair */}
                  {hover?.k === p.k && p.s[hover.i] != null && (
                    <g pointerEvents="none">
                      <line
                        x1={model.x(model.dates[hover.i])}
                        x2={model.x(model.dates[hover.i])}
                        y1={PM.top}
                        y2={PH + PM.top - PM.bottom}
                        stroke="var(--ink-2)"
                        strokeWidth={1}
                      />
                      <circle cx={model.x(model.dates[hover.i])} cy={p.y(p.s[hover.i]!)} r={3.5} fill={DRUG_COLORS[p.k]} stroke="var(--surface)" strokeWidth={2} />
                    </g>
                  )}

                  <rect
                    x={0}
                    y={0}
                    width={pw}
                    height={H}
                    fill="transparent"
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                      const parentRect = e.currentTarget.ownerSVGElement!.parentElement!.parentElement!.parentElement!.getBoundingClientRect();
                      const date = model.x.invert(e.clientX - rect.left);
                      const i = Math.min(model.months.length - 1, Math.max(0, bisector((d: Date) => d).center(model.dates, date)));
                      setHover({ k: p.k, i });
                      setTip({
                        x: rect.left - parentRect.left + model.x(model.dates[i]),
                        y: rect.top - parentRect.top + (e.clientY - rect.top),
                        content: (
                          <>
                            <div className="tt-date">{ymLabel(model.months[i])}</div>
                            <TooltipRow color={DRUG_COLORS[p.k]} label={DRUG_LABELS[p.k]} value={p.s[i] != null ? fmtInt(p.s[i]!) : "—"} />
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
              </div>
            );
          })}
        </div>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}
