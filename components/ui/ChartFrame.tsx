"use client";

import { ReactNode, useState } from "react";
import InfoTip from "@/components/ui/InfoTip";

interface Props {
  title: string;
  /** Short, always-visible subtitle. For a longer explanation, use infoText instead. */
  subtitle?: string;
  /** Wordy explanation tucked behind a hover/tap "i" icon next to the title. */
  infoText?: string;
  controls?: ReactNode;
  /** Rendered when the reader toggles "Table" — the WCAG-clean twin. */
  table?: () => ReactNode;
  source?: ReactNode;
  children: ReactNode;
  /** Tighter vertical rhythm for dense grids of many panels. */
  compact?: boolean;
}

export default function ChartFrame({ title, subtitle, infoText, controls, table, source, children, compact }: Props) {
  const [showTable, setShowTable] = useState(false);

  return (
    <figure className={compact ? "chart-frame chart-frame-compact" : "chart-frame"}>
      <div className="cf-head">
        <div>
          <h3>
            {title}
            {infoText && <InfoTip text={infoText} />}
          </h3>
          {subtitle && <p className="cf-sub">{subtitle}</p>}
        </div>
        <div className="controls">
          {controls}
          {table && (
            <button
              className="btn"
              aria-pressed={showTable}
              onClick={() => setShowTable((s) => !s)}
            >
              {showTable ? "Chart" : "Table"}
            </button>
          )}
        </div>
      </div>
      <div className="chart-body">{showTable && table ? table() : children}</div>
      {source && <figcaption className="cf-note">{source}</figcaption>}
    </figure>
  );
}
