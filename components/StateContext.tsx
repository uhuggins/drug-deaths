"use client";

import { createContext, ReactNode, useContext, useState } from "react";

const Ctx = createContext<{ state: string; setState: (s: string, scroll?: boolean) => void }>({
  state: "NY",
  setState: () => {},
});

export const useSelectedState = () => useContext(Ctx);

export default function StateProvider({ children }: { children: ReactNode }) {
  const [state, set] = useState("NY");
  const setState = (s: string, scroll = false) => {
    set(s);
    if (scroll) document.getElementById("explorer")?.scrollIntoView({ behavior: "smooth" });
  };
  return <Ctx.Provider value={{ state, setState }}>{children}</Ctx.Provider>;
}
