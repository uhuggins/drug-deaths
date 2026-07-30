"use client";

import { ReactNode, useState } from "react";

interface Props {
  title: string;
  subtitle?: string;
  controls?: ReactNode;
  /** Rendered when the reader toggles "Table" — the WCAG-clean twin. */
  table?: () => ReactNode;
  source?: ReactNode;
  children: ReactNode;
}

export default function ChartFrame({ title, subtitle, controls, table, source, children }: Props) {
  const [showTable, setShowTable] = useState(false);

  return (
    <figure className="chart-frame">
      <div className="cf-head">
        <div>
          <h3>{title}</h3>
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
