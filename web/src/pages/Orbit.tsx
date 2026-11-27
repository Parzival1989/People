import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BalanceChart } from "../components/BalanceChart";
import { OrbitChart } from "../components/OrbitChart";
import { VerdictTag } from "../components/VerdictTag";
import { CIRCLES, VERDICTS, VERDICT_ORDER, balanceText, lastContactText } from "../format";
import { useData, useUi } from "../state";
import type { Verdict } from "../types";

export function OrbitPage() {
  const { people } = useData();
  const ui = useUi();
  const [view, setView] = useState<"orbit" | "balance">("orbit");
  const [filter, setFilter] = useState<Set<Verdict> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(() => (people ?? []).filter((p) => !p.archived), [people]);
  const counts = useMemo(() => {
    const c: Record<Verdict, number> = { nurture: 0, keep: 0, watch: 0, protect: 0, unknown: 0 };
    visible.forEach((p) => c[p.score.verdict]++);
    return c;
  }, [visible]);
  const selected = visible.find((p) => p.id === selectedId) ?? null;

  function toggle(v: Verdict) {
    setFilter((cur) => {
      if (cur === null) return new Set([v]);
      const next = new Set(cur);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next.size === 0 ? null : next;
    });
  }

  if (visible.length === 0) {
    return (
      <section className="page">
        <header className="page__head"><h1 className="page__title">Orbit</h1></header>
        <div className="empty">
          <h2 className="empty__title">Start with the people who matter most</h2>
          <p className="empty__text">
            Add a few people, then log how your time with them went. Once you have three entries for someone, they get a place on your map.
          </p>
          <div className="empty__actions">
            <button className="btn btn--primary" onClick={() => ui.openPerson()}>Add a person</button>
            <button className="btn btn--quiet" onClick={ui.openImport}>Import contacts</button>
          </div>
        </div>
      </section>
    );
  }

  const plotted = visible.filter((p) => p.score.count > 0).length;

  return (
    <section className="page">
      <header className="page__head">
        <h1 className="page__title">Orbit</h1>
        <div className="segmented" role="tablist" aria-label="Chart view">
          <button role="tab" aria-selected={view === "orbit"} className={view === "orbit" ? "segmented__on" : ""}
            onClick={() => setView("orbit")}>Orbit</button>
          <button role="tab" aria-selected={view === "balance"} className={view === "balance" ? "segmented__on" : ""}
            onClick={() => setView("balance")}>Balance</button>
        </div>
      </header>

      <div className="orbit">
        <div className="orbit__chart">
          {view === "orbit"
            ? <OrbitChart people={visible} selectedId={selectedId} active={filter} onSelect={setSelectedId} />
            : <BalanceChart people={visible.filter((p) => !filter || filter.has(p.score.verdict))}
                selectedId={selectedId} onSelect={setSelectedId} />}
          <p className="chart__caption">
            {view === "orbit"
              ? "Each ring is a circle of your life. Closer to the centre means better for you."
              : plotted < visible.length
                ? `Left to right: how they treat you. Bottom to top: how you treat them. ${visible.length - plotted} without entries aren't shown.`
                : "Left to right: how they treat you. Bottom to top: how you treat them."}
          </p>
        </div>

        <aside className="orbit__side">
          <ul className="legend" aria-label="Filter by verdict">
            {VERDICT_ORDER.map((v) => (
              <li key={v}>
                <button className={`legend__item${filter?.has(v) ? " legend__item--on" : ""}`}
                  aria-pressed={filter?.has(v) ?? false} onClick={() => toggle(v)} disabled={counts[v] === 0}>
                  <VerdictTag verdict={v} />
                  <span className="legend__count">{counts[v]}</span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <div className="peek" aria-live="polite">
              <div className="peek__top">
                <h2 className="peek__name">{selected.name}</h2>
                <span className="muted">{[selected.relation, CIRCLES[selected.circle].label].filter(Boolean).join(" · ")}</span>
              </div>
              <VerdictTag verdict={selected.score.verdict} />
              <p className="peek__blurb">{VERDICTS[selected.score.verdict].blurb}</p>
              <dl className="stats stats--tight">
                <div><dt>Good for me</dt><dd>{selected.score.goodForMe ?? "–"}</dd></div>
                <div><dt>Karma</dt><dd>{selected.score.karma ?? "–"}</dd></div>
              </dl>
              <p className="muted">{balanceText(selected.score.balance, selected.score.count)} · Last contact: {lastContactText(selected.score)}</p>
              <div className="peek__actions">
                <Link className="btn btn--primary" to={`/people/${selected.id}`}>Open profile</Link>
                <button className="btn btn--quiet" onClick={() => ui.openLog(selected.id)}>Log interaction</button>
              </div>
            </div>
          ) : (
            <p className="muted peek__hint">Tap a person on the chart to see how things stand.</p>
          )}
        </aside>
      </div>
    </section>
  );
}
