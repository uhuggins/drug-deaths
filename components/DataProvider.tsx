"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import type { AllData } from "@/lib/types";

const DataContext = createContext<AllData | null>(null);

export function useData() {
  return useContext(DataContext);
}

const FILES = ["us", "states", "drugs", "changes", "ratio", "meta"] as const;

export default function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AllData | null>(null);

  useEffect(() => {
    Promise.all(
      FILES.map((f) => fetch(`/data/${f}.json`).then((r) => {
        if (!r.ok) throw new Error(`failed to load ${f}.json`);
        return r.json();
      })),
    )
      .then(([us, states, drugs, changes, ratio, meta]) =>
        setData({ us, states, drugs, changes, ratio, meta }),
      )
      .catch((e) => console.error(e));
  }, []);

  return <DataContext.Provider value={data}>{children}</DataContext.Provider>;
}
