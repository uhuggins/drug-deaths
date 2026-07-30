"use client";

import DataProvider, { useData } from "@/components/DataProvider";
import StateProvider from "@/components/StateContext";
import Sidebar from "@/components/Sidebar";
import StatTile from "@/components/ui/StatTile";
import UsTrend from "@/components/charts/UsTrend";
import DrugLines from "@/components/charts/DrugLines";
import DrugSmallMultiples from "@/components/charts/DrugSmallMultiples";
import GridMap from "@/components/charts/GridMap";
import IndexChart from "@/components/charts/IndexChart";
import DeclineRank from "@/components/charts/DeclineRank";
import StateExplorer from "@/components/charts/StateExplorer";
import StateYearGrid from "@/components/charts/StateYearGrid";
import EventsTimeline from "@/components/charts/EventsTimeline";
import { fmtInt, fmtPct, ymLabel, ymShort } from "@/lib/format";

export default function Page() {
  return (
    <DataProvider>
      <StateProvider>
        <div className="shell">
          <Sidebar />
          <main className="main">
            <Masthead />
            <Article />
          </main>
        </div>
      </StateProvider>
    </DataProvider>
  );
}

function Masthead() {
  const data = useData();
  return (
    <header className="masthead">
      <p className="eyebrow">
        <span>Vital statistics · Replication report</span>
        <span className="tag">Updated {data ? ymLabel(data.meta.downloaded.slice(0, 7)) : "2026"}</span>
      </p>
      <h1>The Reversal</h1>
      <p className="dek">
        In 2021, this page&apos;s predecessor charted the steepest rise in American overdose deaths
        ever recorded. Five years later the curve has bent the other way — and fallen faster than it
        ever climbed.
      </p>
      <div className="rule" />
      <p className="byline">
        <span>
          By <b>Uma</b> — a replication of{" "}
          <a href="https://observablehq.com/@uma/drug-deaths">Drug Overdose Deaths during COVID-19</a>{" "}
          (Aug 2021)
        </span>
        <span>
          Data through <b>{data ? ymLabel(data.meta.dataThrough) : "…"}</b> · CDC/NCHS National Vital
          Statistics System
        </span>
      </p>
    </header>
  );
}

function Article() {
  const data = useData();
  const us = data?.changes.US;

  return (
    <article>
      {/* ---------------------------------------------------- background */}
      <section id="background" className="section">
        <div className="prose">
          <h2>Background</h2>
          <p className="kicker">Where this page comes from</p>
          <p>
            In August 2021, the CDC had just released preliminary numbers showing what the pandemic
            did to drug overdose deaths in the United States. The original{" "}
            <a href="https://observablehq.com/@uma/drug-deaths">Observable notebook</a> — written as
            the numbers were still climbing — charted a surge that the{" "}
            <a href="https://www.nytimes.com/interactive/2021/07/14/upshot/drug-overdose-deaths.html">
              New York Times
            </a>{" "}
            called the largest one-year increase ever recorded: deaths up nearly 30% in 2020, past
            93,000, with fentanyl driving lines upward in almost every state.
          </p>
          <p>
            This page re-runs that analysis in 2026, against the same dataset: the National Vital
            Statistics System&apos;s{" "}
            <a href="https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm">
              provisional drug overdose death counts
            </a>
            . Every count is a <em>12-month-ending</em> total — the number of deaths in the year
            ending that month — so each point already smooths a full year of data, and monthly
            values cannot be summed into annual ones. The replication keeps the original&apos;s
            cleaning steps and chart forms, and extends them to what the data shows now.
          </p>
          <p>
            What it shows now is a story the 2021 notebook could not have predicted. Deaths kept
            rising for two more years, plateaued near 112,000, and then — beginning in the fall of
            2023 — fell for thirty consecutive 12-month periods, the longest and steepest decline
            ever recorded in this data.
          </p>
        </div>
        {data && us && (
          <div className="wide">
            <div className="stat-row">
              <StatTile
                label={`Deaths, 12 mo. ending ${ymShort(data.meta.dataThrough)}`}
                value={fmtInt(us.latest!)}
                delta={`${fmtInt(us.latestPred!)} after reporting-lag adjustment`}
                deltaTone="plain"
              />
              <StatTile
                label="Change vs. one year earlier"
                value={fmtPct(us.pctChange!)}
                delta={`${fmtInt(Math.abs(us.countChange!))} fewer deaths`}
                deltaTone="good"
              />
              <StatTile
                label={`From the ${us.peakYm ? ymShort(us.peakYm) : "2023"} peak`}
                value={fmtPct(us.fromPeakPct!)}
                delta={`peak: ${fmtInt(us.peak!)} (delay-adjusted)`}
                deltaTone="good"
              />
              <StatTile
                label="Current level last seen"
                value={us.backTo ? ymShort(us.backTo) : "—"}
                delta="before the COVID surge"
                deltaTone="plain"
              />
            </div>
          </div>
        )}
      </section>

      {/* ------------------------------------------------------ national */}
      <section id="national" className="section">
        <div className="prose">
          <h2>The national curve</h2>
          <p className="kicker">Rise, surge, peak, reversal</p>
          <p>
            The chart the original notebook led with — national 12-month-ending deaths — now has a
            shape nobody drew in 2021. The pandemic surge that the notebook documented in its final
            months turned out to be the middle of the story, not the end. A red marker shows where
            the original data stopped.
          </p>
        </div>
        <div className="wide">
          <UsTrend />
        </div>
        <div className="prose">
          <div className="pull-stat">
            <div className="ps-num">30 straight months</div>
            <p className="ps-cap">
              of falling 12-month-ending death counts since the autumn of 2023 — every single period
              in the current file (the windows overlap, so read this as one long two-and-a-half-year
              slide, not thirty independent data points). The U.S. is back to the level of mid-2019,
              just before the COVID surge this project was born to chart.
            </p>
          </div>
          <p>
            The decline was first visible in provisional data in early 2024 and has compounded
            since: final data recorded 105,007 deaths in 2023, then 79,384 in 2024 — an
            unprecedented 26% one-year drop in the age-adjusted rate — and NCHS estimates 69,973
            for 2025, a third consecutive annual decline. Researchers credit a mix of causes:
            changes in the illicit fentanyl supply, over-the-counter naloxone, expanded treatment,
            and — grimly — a shrinking population of people at risk after a decade of deaths.
          </p>
        </div>
      </section>

      {/* --------------------------------------------------------- drugs */}
      <section id="drugs" className="section">
        <div className="prose">
          <h2>What people are dying from</h2>
          <p className="kicker">New analysis — the 2021 notebook couldn&apos;t see this</p>
          <p>
            In 2021, drug-specific detail was available for only 42 jurisdictions; today it covers
            all but one. The class-level series show that the reversal is not one story but
            several. Deaths involving synthetic opioids — overwhelmingly illicit fentanyl — have
            fallen by more than half from their peak. Heroin has all but vanished from American
            death certificates: from over 16,000 deaths a year in 2017 to under 2,000 now, an
            88% collapse, as fentanyl first displaced it and then declined itself.
          </p>
        </div>
        <div className="wide">
          <DrugLines />
          <div className="chart-frame">
            <div className="cf-head">
              <div>
                <h3>Each drug class against its own peak</h3>
                <p className="cf-sub">
                  Same data, one panel per class — y-scales differ. Every class is now below its
                  peak; they peaked at different times.
                </p>
              </div>
            </div>
            <div className="chart-body">
              <DrugSmallMultiples />
            </div>
          </div>
        </div>
        <div className="prose">
          <p>
            The stimulants tell a second story: cocaine and methamphetamine deaths kept climbing
            for a year after fentanyl turned, peaking in late 2023 — largely because fentanyl
            contaminates and accompanies those supplies. Prescription-opioid and methadone deaths,
            the epidemic&apos;s first wave, have been declining for nearly a decade.
          </p>
          <p className="footnote">
            One reading caveat: death certificates have gotten better at naming drugs. In 2015 only
            81% of overdose certificates specified any drug; today it&apos;s 96%. That understates
            every drug-specific count in the early years — so the fentanyl-era <em>rise</em> is
            somewhat overstated, and the heroin collapse, if anything, understated. These classes
            also overlap: most deaths involve several drugs, so panels cannot be summed.
          </p>
        </div>
      </section>

      {/* -------------------------------------------------------- events */}
      <section id="events" className="section">
        <div className="prose">
          <h2>What bent the curve?</h2>
          <p className="kicker">Events and legislation along the way — timing, not proof</p>
          <p>
            The reversal invited a scramble for credit: naloxone on drugstore shelves, easier
            buprenorphine prescribing, billions in settlement money, precursor crackdowns in China,
            chaos inside the Sinaloa cartel. The timeline below places the major policy, supply,
            and treatment events against the national curve so you can judge the alignments
            yourself.
          </p>
        </div>
        <div className="wide">
          <EventsTimeline />
        </div>
        <div className="prose">
          <p>
            Read it with humility. The largest community-intervention trial ever run — the NIH
            HEALing Communities Study, published in mid-2024 — found <em>no</em> statistically
            significant mortality effect from scaled-up naloxone, treatment linkage, and education
            in 67 hard-hit communities. Careful analysts lean toward supply-side explanations (less
            and weaker fentanyl after 2023&apos;s precursor controls and cartel disruption) plus a
            grim demographic one: after a decade of mass death, the population most at risk is
            smaller. And Oregon cuts both ways — deaths surged under decriminalization while
            fentanyl arrived, and its current steep decline began <em>before</em> recriminalization
            took effect. Timing alone convicts nobody.
          </p>
        </div>
      </section>

      {/* ----------------------------------------------------- geography */}
      <section id="geography" className="section">
        <div className="prose">
          <h2>Where the reversal is happening</h2>
          <p className="kicker">Every state fell from its peak — not every state is still falling</p>
          <p>
            The original notebook&apos;s tile map showed December 2020 against December 2019: red
            almost everywhere, deaths rising in all but two states. The same map today is mostly
            blue. But not uniformly — and that&apos;s the newest story in this data. While the East
            Coast states that were hit hardest are seeing declines of 25% or more, a cluster in the
            Mountain West has turned red again: New Mexico (+27%), Colorado (+14%), and Arizona
            (+8%) are all clearly above their level of a year ago. The Dakotas print increases too,
            though their counts are small enough that percentages jump around.
          </p>
        </div>
        <div className="wide">
          <GridMap />
          <DeclineRank />
          <IndexChart />
        </div>
        <div className="prose">
          <p>
            The index chart above — a direct replication of the original&apos;s — makes the
            geographic spread visible in one frame: set the reference to June 2023 and nearly every
            line dives; set it to January 2015 and you can see each state&apos;s full epidemic
            multiple, West Virginia and the fentanyl-belt states towering over the rest.
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------------- years */}
      <section id="years" className="section">
        <div className="prose">
          <h2>Every state, year by year</h2>
          <p className="kicker">Small multiples — isolate the years, compare the changes</p>
          <p>
            The original notebook&apos;s geofacet compared exactly two years, 2019 against 2020,
            because that was the whole story then. With eleven years on the books the comparison
            deserves both generality and discipline: the bar panels show each state&apos;s
            year-over-year percent change for every calendar year, and the trace panels let you
            overlay any years you choose (2019 vs. 2020 vs. 2024 vs. 2025 by default — the
            original&apos;s comparison, plus the reversal&apos;s). What emerges: 2020 was red
            nearly everywhere at once, but the recovery is staggered — the East turned blue in
            2023, the West a year or more later, and a few Mountain states haven&apos;t turned yet.
          </p>
        </div>
        <div className="wide">
          <StateYearGrid />
        </div>
      </section>

      {/* ------------------------------------------------------ explorer */}
      <section id="explorer" className="section">
        <div className="prose">
          <h2>Every state</h2>
          <p className="kicker">The original&apos;s exploration dashboard, rebuilt</p>
          <p>
            Pick any jurisdiction — including Washington D.C., New York City (reported separately
            from New York State), and, new since May 2026, Puerto Rico. The panels update
            everything: the full trend, the last three years month-by-month (the original&apos;s
            2019-vs-2020 comparison, generalized), overdose deaths as a share of all deaths, and
            the drug-class breakdown where data quality permits.
          </p>
        </div>
        <div className="wide">
          <StateExplorer />
        </div>
      </section>

      {/* ------------------------------------------------------- methods */}
      <section id="methods" className="section">
        <div className="prose">
          <h2>A note on the data</h2>
          <p className="kicker">What changed between 2021 and 2026</p>
          <p>
            Replicating a five-year-old analysis means checking whether the ground shifted
            underneath it. The dataset (
            <a href="https://data.cdc.gov/d/xkb8-kh2a">xkb8-kh2a</a>) still updates monthly with
            the same twelve columns and the same indicator labels, and the same three
            data-quality rules — but several things changed that affect comparisons:
          </p>
          <ul>
            <li>
              <b>The reporting lag was cut from six months to four</b> in early 2022, so the
              freshest period here (Feb 2026) is closer to real time than 2021 readers ever got.
            </li>
            <li>
              <b>Predicted counts are rebuilt on newer final data.</b> The adjustment for
              reporting delay is now fit on final 2024 data (it was fit on 2019 data in 2021), and
              estimates for 2015–2024 are anchored to final files. The provisional tail is
              short: reported and predicted differ by about 1.6% in the latest period.
            </li>
            <li>
              <b>Drug-specific reporting expanded from 42 to 52 jurisdictions.</b> Ten states that
              lacked quality drug-specificity in 2021 (including Pennsylvania and Michigan) now
              report, with history backfilled to 2015. Only Louisiana is still excluded entirely;
              Florida, North Carolina, North Dakota, Nevada, and Oregon fail quality criteria for
              the most recent period. NCHS still warns against comparing drug-specific counts
              across jurisdictions.
            </li>
            <li>
              <b>Puerto Rico was added in May 2026</b>, backfilled to 2015 — and is <em>not</em>{" "}
              included in the U.S. total.
            </li>
            <li>
              <b>The update cadence hiccupped once:</b> no releases went out during the federal
              shutdown of October–December 2025. The dataset resumed monthly updates in January
              2026.
            </li>
          </ul>
          <p>
            Standing caveats carry over from the original: these are provisional counts by{" "}
            <em>jurisdiction of occurrence</em>; they will not match final, residence-based annual
            totals (final 2024: 79,384 vs. 81,313 provisional-predicted); counts under 10 are
            suppressed; and 12-month-ending windows overlap, so never sum them.
          </p>
          <p className="kicker" style={{ marginTop: "2em" }}>How this analysis guards against the data&apos;s traps</p>
          <ul>
            <li>
              <b>All summary statistics use predicted (delay-adjusted) counts.</b> Reported counts
              in the newest periods run low — nationally by 1.6%, but by 20% in Oregon, 14% in
              Nevada, and 12% in North Carolina, the three states with unusual reporting delays.
              Computed on reported values, Oregon&apos;s decline from peak would read −54%; the
              honest, adjusted figure is −45%. The trend lines draw reported values (with the
              predicted series dashed on the national chart), and the explorer warns when a
              state&apos;s recent dip is partly a reporting artifact.
            </li>
            <li>
              <b>Overlapping windows are one slide, not thirty.</b> Adjacent 12-month-ending points
              share eleven months of data, so &ldquo;30 consecutive declines&rdquo; is a statement
              about the shape of one heavily smoothed curve — phrased that way throughout.
            </li>
            <li>
              <b>Small states get a dagger (†).</b> Seven jurisdictions record fewer than ~250
              deaths a year (MT, ND, NE, RI, SD, VT, WY); their percent changes swing on a handful
              of deaths and are flagged wherever they appear.
            </li>
            <li>
              <b>Drug-specific trends carry a certification bias.</b> The share of certificates
              specifying any drug rose from 81% (2015) to 96% (now), understating early drug-class
              counts — noted beside the drug charts, and one reason drug-specific numbers are never
              compared across jurisdictions here.
            </li>
            <li>
              <b>Rates, not just counts, matter for burden</b> — this dataset has no population
              denominators or age adjustment, so cross-state <em>level</em> comparisons (as opposed
              to each state against itself) are avoided. D.C.&apos;s numbers also include
              non-resident deaths, which inflates its apparent burden.
            </li>
          </ul>
          <p className="footnote">
            Pipeline: Python replaces the original&apos;s R (
            <a href="https://static-uma.vercel.app/nvss-drug-deaths">RMarkdown workbook</a>), with
            the same steps — month recode, date formatting, year-over-year change, drug-to-total
            ratio — plus the new peak and drug-class artifacts. Charts are D3 in React; the tile
            map, index chart, and dashboards replicate the original&apos;s Observable Plot and D3
            cells. Sources: NCHS{" "}
            <a href="https://www.cdc.gov/nchs/products/databriefs/db549.htm">Data Brief 549</a>{" "}
            (final 2024),{" "}
            <a href="https://www.cdc.gov/nchs/pressroom/releases/20260513.htm">
              NCHS May 2026 release
            </a>{" "}
            (2025 estimates), and the{" "}
            <a href="https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm">
              VSRR technical notes
            </a>
            .
          </p>
          <p className="footnote">
            {data && (
              <>
                This page&apos;s data was downloaded {data.meta.downloaded} and runs through the 12
                months ending {ymLabel(data.meta.dataThrough)}. Cleaned artifacts:{" "}
                <a href="/data/us.json">us</a> · <a href="/data/states.json">states</a> ·{" "}
                <a href="/data/drugs.json">drugs</a> · <a href="/data/changes.json">changes</a> ·{" "}
                <a href="/data/ratio.json">ratio</a> · <a href="/data/meta.json">meta</a>
              </>
            )}
          </p>
        </div>
      </section>
    </article>
  );
}
