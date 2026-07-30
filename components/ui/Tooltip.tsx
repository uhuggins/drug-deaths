"use client";

import { ReactNode } from "react";

export interface TooltipState {
  x: number;
  y: number;
  content: ReactNode;
}

/** Absolutely-positioned tooltip inside a position:relative chart body. */
export default function Tooltip({ tip, width }: { tip: TooltipState | null; width: number }) {
  if (!tip) return null;
  const flip = tip.x > width - 190;
  return (
    <div
      className="viz-tooltip"
      role="status"
      style={{
        left: flip ? undefined : tip.x + 14,
        right: flip ? width - tip.x + 14 : undefined,
        top: Math.max(0, tip.y - 20),
      }}
    >
      {tip.content}
    </div>
  );
}

export function TooltipRow({
  color,
  label,
  value,
}: {
  color?: string;
  label: string;
  value: string;
}) {
  return (
    <div className="tt-row">
      {color && <span className="tt-key" style={{ borderTopColor: color }} />}
      <span className="tt-label">{label}</span>
      <span className="tt-val">{value}</span>
    </div>
  );
}
