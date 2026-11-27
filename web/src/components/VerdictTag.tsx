import { VERDICTS } from "../format";
import type { Verdict } from "../types";

/** Colour plus a text label, so the verdict never relies on colour alone. */
export function VerdictTag({ verdict }: { verdict: Verdict }) {
  const v = VERDICTS[verdict];
  return (
    <span className="tag">
      <span className={`tag__dot tag__dot--${verdict}`} style={{ background: verdict === "unknown" ? "transparent" : v.color, borderColor: v.color }} />
      {v.label}
    </span>
  );
}
