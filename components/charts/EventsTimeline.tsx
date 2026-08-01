"use client";

import { useMemo, useState } from "react";
import { curveMonotoneX, line, max, scaleLinear, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import ChartFrame from "@/components/ui/ChartFrame";
import { useMeasure } from "@/components/ui/useMeasure";
import { ymShort, ymToDate } from "@/lib/format";

const CURVE_H = 260;
const M = { top: 20, right: 24, bottom: 8, left: 46 };
// federal COVID-19 public health emergency window (Jan 31, 2020 – May 11, 2023)
const PANDEMIC_START = "2020-01";
const PANDEMIC_END = "2023-05";

type Cat = "federal" | "state" | "supply" | "treatment";
const CATS: Cat[] = ["federal", "state", "supply", "treatment"];

const CAT_META: Record<Cat, { label: string; color: string }> = {
  federal: { label: "Federal policy", color: "var(--accent)" },
  state: { label: "State policy", color: "var(--c-methadone)" },
  supply: { label: "Supply & enforcement", color: "var(--surge)" },
  treatment: { label: "Treatment & harm reduction", color: "var(--cool)" },
};

interface Ev {
  ym: string;
  cat: Cat;
  title: string;
  detail: string;
}

// Dates verified July 2026 (congress.gov, FDA, DEA, UNODC, Oregon courts, NCHS).
const EVENTS: Ev[] = [
  { ym: "2018-02", cat: "federal", title: "Fentanyl analogues scheduled (temporary)", detail: "DEA places all fentanyl-related substances in Schedule I class-wide, on a temporary basis repeatedly extended until 2025." },
  { ym: "2018-10", cat: "federal", title: "SUPPORT Act", detail: "Broadest federal opioid package to date: treatment expansion, prescription-monitoring, Medicaid coverage options." },
  { ym: "2019-05", cat: "supply", title: "China schedules all fentanyl analogues", detail: "Class-wide control effective May 1, 2019. Finished-fentanyl shipments give way to precursor chemicals synthesized into fentanyl in Mexico." },
  { ym: "2020-03", cat: "treatment", title: "COVID emergency; telehealth buprenorphine", detail: "Pandemic isolates users and disrupts services — deaths surge. DEA simultaneously allows buprenorphine initiation by telehealth." },
  { ym: "2021-02", cat: "state", title: "Oregon Measure 110 takes effect", detail: "Voter-approved decriminalization of drug possession begins Feb 1, 2021 — just as fentanyl saturates the western market." },
  { ym: "2022-07", cat: "treatment", title: "Opioid settlement payouts begin", detail: "First waves of ~$50B+ in distributor/manufacturer/pharmacy settlements start reaching states and counties." },
  { ym: "2022-12", cat: "treatment", title: "X-waiver eliminated", detail: "Consolidated Appropriations Act (signed Dec 29, 2022) lets any DEA-registered clinician prescribe buprenorphine — the MAT Act." },
  { ym: "2023-01", cat: "supply", title: "Ovidio Guzmán arrested", detail: "Sinaloa cartel's fentanyl-linked faction leader captured (Jan 5), extradited to the U.S. that September." },
  { ym: "2023-03", cat: "treatment", title: "FDA approves over-the-counter Narcan", detail: "First OTC naloxone approval, March 29, 2023." },
  { ym: "2023-04", cat: "supply", title: "Xylazine declared an emerging threat", detail: "White House designation (Apr 12, 2023) as the veterinary sedative spreads through the fentanyl supply." },
  { ym: "2023-09", cat: "treatment", title: "OTC Narcan reaches store shelves", detail: "Nationwide retail availability begins September 2023 — the same month the national 12-month curve starts falling." },
  { ym: "2023-11", cat: "supply", title: "U.S.–China counternarcotics agreement", detail: "Biden–Xi Woodside summit restarts cooperation; Chinese precursor crackdowns and company actions follow. DEA later reports falling fentanyl purity." },
  { ym: "2024-07", cat: "supply", title: "El Mayo Zambada arrested", detail: "Sinaloa co-founder seized July 25, 2024; the ensuing cartel civil war disrupts Pacific-route fentanyl production and logistics." },
  { ym: "2024-09", cat: "state", title: "Oregon recriminalizes (HB 4002)", detail: "Possession again a misdemeanor from Sept 1, 2024, with treatment off-ramps. Oregon is now among the fastest-falling states — as it was before the change took effect." },
  { ym: "2025-06", cat: "supply", title: "China schedules remaining precursors & nitazenes", detail: "Beijing completes control of all INCB-listed fentanyl precursors (June) and the nitazene class (July); export controls on 13 precursors follow in November." },
  { ym: "2025-07", cat: "federal", title: "HALT Fentanyl Act", detail: "Signed July 17, 2025: fentanyl-related substances moved permanently to Schedule I." },
];

const eventKey = (e: Ev) => e.ym + e.title;

export default function EventsTimeline() {
  const data = useData();
  const { ref, width } = useMeasure();
  const [hidden, setHidden] = useState<Set<Cat>>(new Set());
  const [active, setActive] = useState<string | null>(null);

  const toggleCat = (c: Cat) =>
    setHidden((cur) => {
      const next = new Set(cur);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      // never allow hiding every category — that leaves a blank chart
      return next.size === CATS.length ? cur : next;
    });

  const model = useMemo(() => {
    if (!data || !width) return null;
    const { months, odPred } = data.us;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);
    const y = scaleLinear()
      .domain([0, (max(odPred, (d) => d ?? 0) ?? 0) * 1.08])
      .range([CURVE_H - M.bottom, M.top]);
    const path = line<number>()
      .defined((i) => odPred[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(odPred[i]!))
      .curve(curveMonotoneX)(months.map((_, i) => i));

    const events = EVENTS.filter((e) => !hidden.has(e.cat))
      .map((e) => {
        const mi = months.indexOf(e.ym);
        const v = mi >= 0 ? odPred[mi] : null;
        const ey = v != null ? y(v) : CURVE_H - M.bottom;
        return { ...e, ex: x(ymToDate(e.ym)), ey };
      })
      .sort((a, b) => a.ex - b.ex);

    return { months, dates, x, y, path, events };
  }, [data, width, hidden]);

  const visibleEvents = useMemo(() => EVENTS.filter((e) => !hidden.has(e.cat)), [hidden]);

  const table = () => (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Category</th>
            <th scope="col">Event</th>
            <th scope="col">Detail</th>
          </tr>
        </thead>
        <tbody>
          {EVENTS.map((e) => (
            <tr key={e.ym + e.title}>
              <td>{ymShort(e.ym)}</td>
              <td>{CAT_META[e.cat].label}</td>
              <td>{e.title}</td>
              <td style={{ textAlign: "left", whiteSpace: "normal" }}>{e.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <ChartFrame
      title="Events along the curve"
      subtitle="Policy, supply, and treatment milestones against the national 12-month-ending curve (delay-adjusted). Click a category to show or hide it, or an event below to locate it. Placement shows timing, not causation."
      table={table}
      source={
        <span>Dates verified against congress.gov, FDA/DEA announcements, UNODC, and Oregon court records, July 2026.</span>
      }
    >
      {/* legend — doubles as a category filter */}
      <div role="group" aria-label="Filter by category" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {CATS.map((c) => {
          const on = !hidden.has(c);
          return (
            <button
              key={c}
              className="btn"
              aria-pressed={on}
              onClick={() => toggleCat(c)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                opacity: on ? 1 : 0.45,
                borderColor: on ? CAT_META[c].color : "var(--border)",
              }}
            >
              <span style={{ width: 9, height: 9, borderRadius: 5, background: CAT_META[c].color, display: "inline-block" }} />
              {CAT_META[c].label}
            </button>
          );
        })}
      </div>

      {/* the curve, with full-height event lines and a pandemic plot band */}
      <div ref={ref}>
        {model && (
          <svg width={width} height={CURVE_H} role="img" aria-label="U.S. overdose-death curve with full-height marker lines for each policy or supply event, at its true position on the curve, and a shaded band for the COVID-19 public health emergency.">
            {/* pandemic plot band, behind everything */}
            <rect
              x={model.x(ymToDate(PANDEMIC_START))}
              y={M.top}
              width={Math.max(0, model.x(ymToDate(PANDEMIC_END)) - model.x(ymToDate(PANDEMIC_START)))}
              height={CURVE_H - M.top - M.bottom}
              fill="var(--muted)"
              opacity={0.1}
            />
            <text
              x={(model.x(ymToDate(PANDEMIC_START)) + model.x(ymToDate(PANDEMIC_END))) / 2}
              y={M.top + 12}
              textAnchor="middle"
              fill="var(--muted)"
              fontSize={10.5}
              fontWeight={600}
              style={{ textTransform: "uppercase", letterSpacing: "0.06em" }}
            >
              COVID-19 emergency
            </text>

            {model.y.ticks(3).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11}>
                  {t === 0 ? "0" : `${t / 1000}k`}
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(1)!).map((d) => (
              <g key={+d}>
                <line className="gridline" x1={model.x(d)} x2={model.x(d)} y1={M.top} y2={CURVE_H - M.bottom} strokeDasharray="2 3" opacity={0.4} />
                <text x={model.x(d)} y={CURVE_H - M.bottom + 16} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
                  {String(d.getUTCFullYear()).slice(2)}
                </text>
              </g>
            ))}

            {/* full-height marker line for each event, from the axis up to the curve */}
            {model.events.map((e) => {
              const key = eventKey(e);
              const isActive = active === key;
              return (
                <g
                  key={key}
                  style={{ cursor: "pointer" }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${ymShort(e.ym)}: ${e.title}. ${e.detail}`}
                  onPointerEnter={() => setActive(key)}
                  onFocus={() => setActive(key)}
                  onPointerLeave={() => setActive((a) => (a === key ? null : a))}
                >
                  {/* generous invisible hit target, since the line itself is thin */}
                  <rect x={e.ex - 8} y={M.top} width={16} height={CURVE_H - M.top - M.bottom} fill="transparent" />
                  <line
                    x1={e.ex}
                    x2={e.ex}
                    y1={M.top}
                    y2={CURVE_H - M.bottom}
                    stroke={CAT_META[e.cat].color}
                    strokeWidth={isActive ? 2 : 1}
                    opacity={isActive ? 0.9 : 0.4}
                  />
                </g>
              );
            })}

            <path d={model.path ?? undefined} fill="none" stroke="var(--ink-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />

            {/* dot marking each event's true position on the curve, drawn on top */}
            {model.events.map((e) => {
              const key = eventKey(e);
              const isActive = active === key;
              return (
                <circle
                  key={`d${key}`}
                  cx={e.ex}
                  cy={e.ey}
                  r={isActive ? 5 : 3.5}
                  fill={CAT_META[e.cat].color}
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                  pointerEvents="none"
                />
              );
            })}
          </svg>
        )}
      </div>

      {/* chronological event list — every entry always visible, no hidden hover-only content */}
      <div
        role="list"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: 3,
          marginTop: 4,
          paddingTop: 12,
          borderTop: "1px solid var(--grid)",
        }}
      >
        {visibleEvents.map((e) => {
          const key = eventKey(e);
          const isActive = active === key;
          return (
            <div
              key={key}
              role="listitem"
              tabIndex={0}
              onPointerEnter={() => setActive(key)}
              onFocus={() => setActive(key)}
              onPointerLeave={() => setActive((a) => (a === key ? null : a))}
              style={{
                display: "flex",
                gap: 8,
                padding: "6px 8px",
                borderRadius: 6,
                cursor: "default",
                background: isActive ? "var(--page)" : "transparent",
                fontFamily: "var(--sans)",
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  background: CAT_META[e.cat].color,
                  flex: "none",
                  marginTop: 5,
                }}
              />
              <div>
                <div style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                  <span style={{ fontWeight: 700, color: "var(--ink)" }}>{ymShort(e.ym)}</span>{" "}
                  <span style={{ color: isActive ? "var(--ink)" : "var(--ink-2)", fontWeight: isActive ? 600 : 400 }}>
                    {e.title}
                  </span>
                </div>
                {isActive && (
                  <div style={{ fontSize: 12, color: "var(--ink-2)", lineHeight: 1.5, marginTop: 2 }}>{e.detail}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
