interface Props {
  label: string;
  value: string;
  delta?: string;
  /** up is bad for mortality — caller decides polarity */
  deltaTone?: "good" | "bad" | "plain";
}

export default function StatTile({ label, value, delta, deltaTone = "plain" }: Props) {
  return (
    <div className="stat-tile">
      <div className="st-label">{label}</div>
      <div className="st-value">{value}</div>
      {delta && <div className={`st-delta ${deltaTone}`}>{delta}</div>}
    </div>
  );
}
