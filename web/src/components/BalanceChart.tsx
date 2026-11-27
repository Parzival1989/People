import { useMemo } from "react";
import { VERDICTS, initials } from "../format";
import type { PersonView } from "../types";

const SIZE = 460;
const M = 44; // margin around the plot
const PLOT = SIZE - M * 2;

// Axis runs -2.5..2.5 so people at the extremes stay inside the plot.
const x = (v: number) => M + ((v + 2.5) / 5) * PLOT;
const y = (v: number) => SIZE - M - ((v + 2.5) / 5) * PLOT;

/** Each person at (how they treat me, how I treat them). The diagonal is a balanced relationship. */
export function BalanceChart({ people, selectedId, onSelect }: {
  people: PersonView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const points = useMemo(() => {
    const seen = new Map<string, number>();
    return people.filter((p) => p.score.count > 0).map((p, i) => {
      // Nudge people who share the same averages apart so they stay visible.
      const key = `${p.score.their.toFixed(1)}|${p.score.mine.toFixed(1)}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      const a = n * 2.4 + i * 0.1;
      const off = n === 0 ? 0 : 7 + n * 3;
      return { p, cx: x(p.score.their) + Math.cos(a) * off, cy: y(p.score.mine) + Math.sin(a) * off };
    });
  }, [people]);

  return (
    <svg className="chart" viewBox={`0 0 ${SIZE} ${SIZE}`} role="group"
      aria-label="Balance chart. Horizontal: how they treat you. Vertical: how you treat them.">
      <rect x={M} y={M} width={PLOT} height={PLOT} className="chart__plot" />
      <line x1={x(0)} y1={M} x2={x(0)} y2={SIZE - M} className="chart__axis" />
      <line x1={M} y1={y(0)} x2={SIZE - M} y2={y(0)} className="chart__axis" />
      <line x1={M} y1={SIZE - M} x2={SIZE - M} y2={M} className="chart__diagonal" />

      <text x={SIZE - M - 8} y={M + 20} textAnchor="end" className="chart__quad">Mutual</text>
      <text x={M + 8} y={M + 20} className="chart__quad">You give more</text>
      <text x={SIZE - M - 8} y={SIZE - M - 10} textAnchor="end" className="chart__quad">They give more</text>
      <text x={M + 8} y={SIZE - M - 10} className="chart__quad">Strained</text>

      <text x={M} y={SIZE - 12} className="chart__axis-label">They treat me badly</text>
      <text x={SIZE - M} y={SIZE - 12} textAnchor="end" className="chart__axis-label">They treat me well</text>
      <text transform={`translate(14 ${SIZE - M}) rotate(-90)`} className="chart__axis-label">I treat them badly</text>
      <text transform={`translate(14 ${M}) rotate(-90)`} textAnchor="end" className="chart__axis-label">I treat them well</text>

      {points.map(({ p, cx, cy }, i) => {
        const v = p.score.verdict;
        const isSel = p.id === selectedId;
        return (
          <g key={p.id} data-v={v} className={`dot${isSel ? " dot--selected" : ""}`} style={{ ["--i" as string]: i }}
            transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}
            tabIndex={0} role="button" aria-pressed={isSel}
            aria-label={`${p.name}: they treat you ${p.score.their.toFixed(1)}, you treat them ${p.score.mine.toFixed(1)}, ${VERDICTS[v].label}`}
            onClick={() => onSelect(p.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(p.id);
              }
            }}>
            <circle r={18} className="dot__hit" />
            <g className="dot__inner">
              <circle r={11} className={`dot__body${v === "unknown" ? " dot__body--unknown" : ""}`}
                style={{ fill: v === "unknown" ? "var(--surface)" : VERDICTS[v].color, stroke: VERDICTS[v].color }} />
              <text y={3} textAnchor="middle" className="dot__initials">{initials(p.name)}</text>
            </g>
            <title>{p.name}</title>
            {isSel && <circle r={16} className="chart__select" />}
          </g>
        );
      })}
    </svg>
  );
}
