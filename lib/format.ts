import { format, utcFormat, utcParse } from "d3";

export const fmtInt = format(",.0f");
export const fmtCompact = (n: number) =>
  Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(Math.abs(n) >= 10000 ? 0 : 1)}k` : format(",")(n);
export const fmtSigned = (n: number) => (n > 0 ? `+${fmtInt(n)}` : fmtInt(n));
export const fmtPct = (n: number, digits = 1) => `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;

const parseYm = utcParse("%Y-%m");
const labelFull = utcFormat("%B %Y");
const labelShort = utcFormat("%b %Y");

export const ymToDate = (ym: string) => parseYm(ym)!;
export const ymLabel = (ym: string) => labelFull(parseYm(ym)!);
export const ymShort = (ym: string) => labelShort(parseYm(ym)!);
export const dateShort = (d: Date) => labelShort(d);
