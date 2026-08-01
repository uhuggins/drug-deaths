"use client";

import { useRef, useState } from "react";

/** A small "i" icon that reveals wordy explanatory text on hover/focus/tap. */
export default function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  return (
    <span
      ref={ref}
      style={{ position: "relative", display: "inline-flex", verticalAlign: "middle" }}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="More about this chart"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        style={{
          width: 16,
          height: 16,
          borderRadius: "50%",
          border: "1px solid var(--muted)",
          color: "var(--muted)",
          background: "transparent",
          fontSize: 10.5,
          fontWeight: 700,
          fontFamily: "var(--sans)",
          lineHeight: 1,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          padding: 0,
        }}
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            zIndex: 40,
            top: "calc(100% + 6px)",
            left: 0,
            width: 280,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            boxShadow: "0 4px 16px rgba(4, 0, 60, 0.14)",
            padding: "9px 11px",
            fontFamily: "var(--sans)",
            fontSize: 12.5,
            lineHeight: 1.5,
            color: "var(--ink-2)",
            fontWeight: 400,
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}
