"use client";

import { useEffect, useState } from "react";

/** Resolve CSS custom properties to concrete colors (D3 scales can't interpolate var()). */
export function useCssVars(names: string[]): Record<string, string> {
  const [vars, setVars] = useState<Record<string, string>>({});

  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      setVars(Object.fromEntries(names.map((n) => [n, cs.getPropertyValue(n).trim()])));
    };
    read();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names.join(",")]);

  return vars;
}
