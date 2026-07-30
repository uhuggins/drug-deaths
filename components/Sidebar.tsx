"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  ["background", "Background"],
  ["national", "The national curve"],
  ["drugs", "What people are dying from"],
  ["events", "What bent the curve?"],
  ["geography", "Where the reversal is happening"],
  ["years", "Every state, year by year"],
  ["explorer", "State explorer"],
  ["methods", "A note on the data"],
];

export default function Sidebar() {
  const [active, setActive] = useState("background");

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    SECTIONS.forEach(([id]) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  return (
    <aside className="sidebar">
      <div className="brand">
        The Reversal
        <small>U.S. drug overdose deaths · 2015–2026</small>
      </div>
      <nav aria-label="Contents">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className={active === id ? "active" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <div className="foot">
        A 2026 replication of the 2021 notebook{" "}
        <a href="https://observablehq.com/@uma/drug-deaths">Drug Overdose Deaths during COVID-19</a>.
        <br />
        <br />
        Data: CDC/NCHS <a href="https://www.cdc.gov/nchs/nvss/vsrr/drug-overdose-data.htm">VSRR provisional counts</a>
      </div>
    </aside>
  );
}
