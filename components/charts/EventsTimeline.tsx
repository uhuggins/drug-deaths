"use client";

import { useMemo, useState } from "react";
import { curveMonotoneX, line, max, scaleLinear, scaleUtc, utcYear } from "d3";
import { useData } from "@/components/DataProvider";
import ChartFrame from "@/components/ui/ChartFrame";
import { useMeasure } from "@/components/ui/useMeasure";
import { fmtInt, ymShort, ymToDate } from "@/lib/format";

const H = 430;
const M = { top: 30, right: 24, bottom: 46, left: 46 };

type Cat = "federal" | "state" | "supply" | "treatment";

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

export default function EventsTimeline() {
  const data = useData();
  const { ref, width } = useMeasure();
  const [active, setActive] = useState<number | null>(null);

  const model = useMemo(() => {
    if (!data || !width) return null;
    const { months, odPred } = data.us;
    const dates = months.map(ymToDate);
    const x = scaleUtc().domain([dates[0], dates[dates.length - 1]]).range([M.left, width - M.right]);
    const y = scaleLinear()
      .domain([0, (max(odPred, (d) => d ?? 0) ?? 0) * 1.08])
      .range([H - M.bottom, M.top]);
    const path = line<number>()
      .defined((i) => odPred[i] != null)
      .x((i) => x(dates[i]))
      .y((i) => y(odPred[i]!))
      .curve(curveMonotoneX)(months.map((_, i) => i));
    const events = EVENTS.map((e) => {
      const mi = months.indexOf(e.ym);
      return { ...e, mi, ex: x(ymToDate(e.ym)), ey: mi >= 0 && odPred[mi] != null ? y(odPred[mi]!) : null };
    });
    return { months, odPred, dates, x, y, path, events };
  }, [data, width]);

  return (
    <ChartFrame
      title="Events along the curve"
      subtitle="Sixteen policy, supply, and treatment milestones, placed on the national 12-month-ending curve (delay-adjusted). Hover or tap an event to locate it. Placement shows timing, not causation."
      source={
        <>
          <span>
            Dates verified against congress.gov, FDA/DEA announcements, UNODC, and Oregon court records, July 2026.
          </span>
        </>
      }
    >
      {/* legend */}
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12.5, fontFamily: "var(--sans)", color: "var(--ink-2)" }}>
        {(Object.keys(CAT_META) as Cat[]).map((c) => (
          <span key={c} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 5, background: CAT_META[c].color, display: "inline-block" }} />
            {CAT_META[c].label}
          </span>
        ))}
      </div>

      <div ref={ref}>
        {model && (
          <svg width={width} height={H} role="img" aria-label="U.S. overdose-death curve annotated with policy and supply events.">
            {model.y.ticks(4).map((t) => (
              <g key={t}>
                <line className="gridline" x1={M.left} x2={width - M.right} y1={model.y(t)} y2={model.y(t)} />
                <text x={M.left - 8} y={model.y(t)} dy="0.32em" textAnchor="end" fill="var(--muted)" fontSize={11.5}>
                  {t === 0 ? "0" : `${t / 1000}k`}
                </text>
              </g>
            ))}
            {model.x.ticks(utcYear.every(1)!).map((d) => (
              <text key={+d} x={model.x(d)} y={H - M.bottom + 16} textAnchor="middle" fill="var(--muted)" fontSize={11.5}>
                {String(d.getUTCFullYear()).slice(2)}
              </text>
            ))}
            <line x1={M.left} x2={width - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--baseline)" />

            <path d={model.path ?? undefined} fill="none" stroke="var(--ink-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />

            {/* event markers on a rail below the axis */}
            {model.events.map((e, i) => {
              const isActive = active === i;
              return (
                <g key={e.ym + e.title}>
                  {isActive && e.ey != null && (
                    <>
                      <line x1={e.ex} x2={e.ex} y1={M.top} y2={H - M.bottom} stroke={CAT_META[e.cat].color} strokeWidth={1.5} />
                      <circle cx={e.ex} cy={e.ey} r={5} fill={CAT_META[e.cat].color} stroke="var(--surface)" strokeWidth={2} />
                      <text
                        x={Math.min(Math.max(e.ex, M.left + 120), width - M.right - 120)}
                        y={M.top - 10}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={700}
                        fill="var(--ink)"
                      >
                        {ymShort(e.ym)} — {e.title}
                      </text>
                    </>
                  )}
                  <circle
                    cx={e.ex}
                    cy={H - M.bottom + 32}
                    r={isActive ? 7 : 5}
                    fill={CAT_META[e.cat].color}
                    stroke="var(--surface)"
                    strokeWidth={2}
                    style={{ cursor: "pointer" }}
                    tabIndex={0}
                    aria-label={`${ymShort(e.ym)}: ${e.title}`}
                    onPointerEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* event list — the always-reachable twin of the hover layer */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
          gap: "2px 24px",
          marginTop: 8,
          fontFamily: "var(--sans)",
        }}
      >
        {model?.events.map((e, i) => (
          <div
            key={e.ym + e.title}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive((a) => (a === i ? null : a))}
            style={{
              padding: "7px 8px",
              borderRadius: 6,
              background: active === i ? "var(--page)" : "transparent",
              borderLeft: `3px solid ${CAT_META[e.cat].color}`,
              marginBottom: 6,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--ink)" }}>
              <span style={{ color: "var(--ink-2)", fontWeight: 600 }}>{ymShort(e.ym)} · </span>
              {e.title}
            </div>
            <div style={{ fontSize: 12, color: "var(--ink-2)", lineHeight: 1.5 }}>{e.detail}</div>
          </div>
        ))}
      </div>
    </ChartFrame>
  );
}
