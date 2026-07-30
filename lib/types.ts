export type Series = (number | null)[];

export interface UsData {
  months: string[];
  od: Series;
  odPred: Series;
  all: Series;
  drugs: Record<string, Series>;
}

export interface StatesData {
  months: string[];
  states: Record<string, { name: string; od: Series; odPred: Series; all: Series }>;
}

export interface DrugsData {
  months: string[];
  states: Record<string, Record<string, Series>>;
}

export interface StateChange {
  name: string;
  latest: number | null;
  latestPred: number | null;
  prior: number | null;
  countChange: number | null;
  pctChange: number | null;
  peak: number | null;
  peakYm: string | null;
  fromPeakPct: number | null;
  backTo: string | null;
  pctComplete: number | null;
  drugSpecific: boolean;
  smallBase: boolean;
  tailGapPct: number | null;
}

export type ChangesData = Record<string, StateChange>;

export interface RatioData {
  months: string[];
  states: Record<string, Series>;
}

export interface MetaData {
  source: string;
  sourcePage: string;
  downloaded: string;
  dataThrough: string;
  priorPeriod: string;
  jurisdictions: number;
  drugSpecificJurisdictions: number;
  noDrugSpecific: string[];
}

export interface AllData {
  us: UsData;
  states: StatesData;
  drugs: DrugsData;
  changes: ChangesData;
  ratio: RatioData;
  meta: MetaData;
}

export const DRUG_LABELS: Record<string, string> = {
  synthetic: "Synthetic opioids (fentanyl)",
  meth: "Psychostimulants (meth)",
  cocaine: "Cocaine",
  natural: "Prescription opioids",
  heroin: "Heroin",
  methadone: "Methadone",
};

export const DRUG_COLORS: Record<string, string> = {
  synthetic: "var(--c-synthetic)",
  meth: "var(--c-meth)",
  cocaine: "var(--c-cocaine)",
  natural: "var(--c-natural)",
  heroin: "var(--c-heroin)",
  methadone: "var(--c-methadone)",
};

/** ICD-10 codes, for footnotes */
export const DRUG_CODES: Record<string, string> = {
  synthetic: "T40.4",
  meth: "T43.6",
  cocaine: "T40.5",
  natural: "T40.2",
  heroin: "T40.1",
  methadone: "T40.3",
};
