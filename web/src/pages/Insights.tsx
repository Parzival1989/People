import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api";
import { CIRCLES, VERDICTS, VERDICT_ORDER, pct } from "../format";
import { useData } from "../state";
import type { InsightItem, Insights } from "../types";

function when(i: InsightItem): string {
  if (i.daysSinceLast === null) return "No entries yet";
  if (i.overdueDays !== null && i.overdueDays > 0) return `${i.overdueDays} days past your ${i.cadenceDays}-day rhythm`;
  return `Last contact ${i.daysSinceLast} days ago`;
}

function Group({ title, lead, items, empty }: { title: string; lead: string; items: InsightItem[]; empty: string }) {
  return (
    <section className="group">
      <h2 className="section-title">{title}</h2>
      <p className="muted group__lead">{lead}</p>
      {items.length === 0 ? <p className="muted">{empty}</p> : (
        <ul className="list">
          {items.map((i) => (
            <li key={i.id}>
              <Link to={`/people/${i.id}`} className="row">
                <span className="row__main">
                  <span className="row__name">{i.name}</span>
                  <span className="row__sub">{CIRCLES[i.circle].label} · {when(i)}</span>
                </span>
                <span className="row__side">
                  <span className="row__score">{i.goodForMe ?? "–"}</span>
                  <span className="row__sub">good for me</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function InsightsPage() {
  const { version } = useData();
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api.get<Insights>("/insights")
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((e) => { if (alive) setError(errorMessage(e)); });
    return () => { alive = false; };
  }, [version]);

  if (error) return <section className="page"><p className="form__error" role="alert">{error}</p></section>;
  if (!data) return <section className="page"><p className="muted">Loading…</p></section>;

  const total = data.timeSplitTotal;
  const good = data.timeSplit.nurture;
  const hard = data.timeSplit.watch + data.timeSplit.protect;

  return (
    <section className="page">
      <header className="page__head"><h1 className="page__title">Time</h1></header>

      <section className="split-bar" aria-labelledby="split-h">
        <h2 id="split-h" className="section-title">Where your last {data.windowDays} days went</h2>
        {total === 0 ? (
          <p className="muted">Log some interactions to see how your time is spread across people.</p>
        ) : (
          <>
            <p className="split-bar__summary">
              {pct(good, total)}% of your logged contact went to people you nurture, and {pct(hard, total)}% to people marked Watch or Step back.
            </p>
            <div className="bar" role="img"
              aria-label={VERDICT_ORDER.map((v) => `${VERDICTS[v].label} ${pct(data.timeSplit[v], total)}%`).join(", ")}>
              {VERDICT_ORDER.filter((v) => data.timeSplit[v] > 0).map((v) => (
                <span key={v} className="bar__seg" style={{ flexGrow: data.timeSplit[v], background: VERDICTS[v].color }} />
              ))}
            </div>
            <ul className="bar__legend">
              {VERDICT_ORDER.filter((v) => data.timeSplit[v] > 0).map((v) => (
                <li key={v}>
                  <span className="tag__dot" style={{ background: v === "unknown" ? "transparent" : VERDICTS[v].color, borderColor: VERDICTS[v].color }} />
                  {VERDICTS[v].label} <b>{pct(data.timeSplit[v], total)}%</b>
                </li>
              ))}
            </ul>
            <p className="muted">This counts logged interactions, not hours.</p>
          </>
        )}
      </section>

      <div className="groups">
        <Group title="Nurture next" lead="Good for you and mutual. The most overdue come first."
          items={data.nurture} empty="No one has earned a Nurture verdict yet. It takes at least 3 entries." />
        <Group title="Reconnect" lead="Healthy relationships you've let slip past your rhythm."
          items={data.reconnect} empty="You're on rhythm with everyone you keep steady." />
        <Group title="Protect your energy" lead="Where things cost you more than they give, or are getting worse."
          items={data.protect} empty="No one is draining you right now." />
      </div>
    </section>
  );
}
