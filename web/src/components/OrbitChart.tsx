import { useMemo } from "react";
import { CIRCLES, CIRCLE_ORDER, VERDICTS, initials } from "../format";
import type { Circle, PersonView, Verdict } from "../types";

const SIZE = 460;
const C = SIZE / 2;
/** Inner and outer radius of each circle's band. The centre is you. */
const BANDS: Record<Circle, [number, number]> = {
  Inner: [44, 108],
  Peripheral: [120, 172],
  New: [184, 222],
};
const PHASE: Record<Circle, number> = { Inner: 0.2, Peripheral: 0.55, New: 0.9 };

interface Dot {
  p: PersonView;
  x: number;
  y: number;
  r: number;
  i: number;
}

/**
 * People placed around you. The ring is the circle they belong to; the distance from the
 * centre inside that ring is how good they are for you (closer = better).
 */
export function OrbitChart({ people, selectedId, active, onSelect }: {
  people: PersonView[];
  selectedId: string | null;
  /** Verdicts that are highlighted. Null = all. */
  active: Set<Verdict> | null;
  onSelect: (id: string) => void;
}) {
  const dots = useMemo(() => {
    const out: Dot[] = [];
    let i = 0;
    for (const circle of CIRCLE_ORDER) {
      const ring = people.filter((p) => p.circle === circle).sort((a, b) => a.name.localeCompare(b.name));
      const [lo, hi] = BANDS[circle];
      ring.forEach((p, k) => {
        const r = 10 + Math.min(4, Math.floor(p.score.count / 3));
        const angle = 2 * Math.PI * ((k + 0.5) / ring.length + PHASE[circle]) - Math.PI / 2;
        const good = p.score.goodForMe;
        const lane = k % 2 === 0 ? -0.14 : 0.14;
        const base = good === null || p.score.verdict === "unknown" ? 0.5 : 1 - good / 100;
        const t = Math.min(1, Math.max(0, 0.5 + (base - 0.5) * 0.8 + lane));
        const pad = r + 3;
        const dist = lo + pad + t * (hi - lo - 2 * pad);
        out.push({ p, r, i: i++, x: C + dist * Math.cos(angle), y: C + dist * Math.sin(angle) });
      });
    }
    return out;
  }, [people]);

  const selected = dots.find((d) => d.p.id === selectedId);

  return (
    <svg className="chart" viewBox={`0 0 ${SIZE} ${SIZE}`} role="group"
      aria-label="Map of the people around you. Each ring is a circle of your life; closer to the centre means better for you.">
      {CIRCLE_ORDER.slice().reverse().map((c, idx) => (
        <circle key={c} cx={C} cy={C} r={BANDS[c][1]} className={`chart__band chart__band--${idx % 2}`} />
      ))}
      {CIRCLE_ORDER.map((c) => (
        <text key={c} x={C} y={C - BANDS[c][1] + 11} textAnchor="middle" className="chart__ring-label">
          {CIRCLES[c].label}
        </text>
      ))}
      <circle cx={C} cy={C} r={28} className="chart__me" />
      <text x={C} y={C + 4} textAnchor="middle" className="chart__me-label">You</text>

      {dots.map((d) => {
        const v = d.p.score.verdict;
        const dim = active !== null && !active.has(v);
        const isSel = d.p.id === selectedId;
        return (
          <g key={d.p.id}
            data-v={v}
            className={`dot${dim ? " dot--dim" : ""}${isSel ? " dot--selected" : ""}`}
            style={{ ["--i" as string]: d.i }}
            transform={`translate(${d.x.toFixed(1)} ${d.y.toFixed(1)})`}
            tabIndex={0} role="button"
            aria-label={`${d.p.name}, ${CIRCLES[d.p.circle].label}, ${VERDICTS[v].label}`}
            aria-pressed={isSel}
            onClick={() => onSelect(d.p.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(d.p.id);
              }
            }}>
            <circle r={d.r + 7} className="dot__hit" />
            <g className="dot__inner">
              <circle r={d.r} className={`dot__body${v === "unknown" ? " dot__body--unknown" : ""}`}
                style={{ fill: v === "unknown" ? "var(--surface)" : VERDICTS[v].color, stroke: VERDICTS[v].color }} />
              <text y={3} textAnchor="middle" className="dot__initials">{initials(d.p.name)}</text>
            </g>
            <title>{d.p.name}</title>
          </g>
        );
      })}

      {selected && (
        <g transform={`translate(${selected.x.toFixed(1)} ${selected.y.toFixed(1)})`} pointerEvents="none">
          <circle r={selected.r + 5} className="chart__select" />
          <text y={-selected.r - 10} textAnchor="middle" className="chart__name">{selected.p.name}</text>
        </g>
      )}
    </svg>
  );
}
