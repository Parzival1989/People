import { useMemo, useState } from "react";
import { Link, Outlet, useMatch } from "react-router-dom";
import { CIRCLES, CIRCLE_ORDER, VERDICTS, initials, lastContactText } from "../format";
import { useData, useUi } from "../state";
import type { Circle, PersonView } from "../types";

type Sort = "name" | "good" | "overdue" | "recent";

function overdueDays(p: PersonView): number {
  return p.score.daysSinceLast === null ? -Infinity : p.score.daysSinceLast - p.cadenceEffective;
}

export function PeopleLayout() {
  const { people } = useData();
  const ui = useUi();
  const hasDetail = !!useMatch("/people/:id");
  const [query, setQuery] = useState("");
  const [circle, setCircle] = useState<Circle | "All" | "Archived">("All");
  const [sort, setSort] = useState<Sort>("name");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (people ?? []).filter((p) => {
      if (circle === "Archived") return p.archived;
      if (p.archived) return false;
      if (circle !== "All" && p.circle !== circle) return false;
      return !q || `${p.name} ${p.nickname ?? ""} ${p.relation ?? ""}`.toLowerCase().includes(q);
    }).filter((p) => circle !== "Archived" || !q || p.name.toLowerCase().includes(q));
    const by: Record<Sort, (a: PersonView, b: PersonView) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      good: (a, b) => (b.score.goodForMe ?? -1) - (a.score.goodForMe ?? -1),
      overdue: (a, b) => overdueDays(b) - overdueDays(a),
      recent: (a, b) => (a.score.daysSinceLast ?? 1e9) - (b.score.daysSinceLast ?? 1e9),
    };
    return list.sort(by[sort]);
  }, [people, query, circle, sort]);

  return (
    <section className={`page split${hasDetail ? " split--detail" : ""}`}>
      <div className="split__list">
        <header className="page__head">
          <h1 className="page__title">People</h1>
          <div className="page__actions">
            <button className="btn btn--quiet" onClick={ui.openImport}>Import</button>
            <button className="btn btn--primary" onClick={() => ui.openPerson()}>Add person</button>
          </div>
        </header>

        <input type="search" className="search" placeholder="Search by name or relationship" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label="Search people" />

        <div className="filters">
          <div className="chips" role="group" aria-label="Filter by circle">
            {(["All", ...CIRCLE_ORDER, "Archived"] as const).map((c) => (
              <button key={c} className={`chip${circle === c ? " chip--on" : ""}`} aria-pressed={circle === c}
                onClick={() => setCircle(c)}>
                {c === "All" || c === "Archived" ? c : CIRCLES[c].label}
              </button>
            ))}
          </div>
          <label className="sort">
            <span className="sr-only">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="name">Name</option>
              <option value="good">Best for me first</option>
              <option value="overdue">Most overdue first</option>
              <option value="recent">Most recent contact</option>
            </select>
          </label>
        </div>

        {rows.length === 0 ? (
          <p className="muted list__empty">
            {(people ?? []).length === 0 ? "No one here yet. Add your first person." : "No one matches that filter."}
          </p>
        ) : (
          <ul className="list">
            {rows.map((p) => (
              <li key={p.id}>
                <Link to={`/people/${p.id}`} className="row" aria-label={`${p.name}, ${VERDICTS[p.score.verdict].label}`}>
                  <span className="avatar" style={{
                    borderColor: VERDICTS[p.score.verdict].color,
                    background: p.score.verdict === "unknown" ? "transparent" : `color-mix(in srgb, ${VERDICTS[p.score.verdict].color} 18%, var(--surface))`,
                  }}>{initials(p.name)}</span>
                  <span className="row__main">
                    <span className="row__name">{p.name}</span>
                    <span className="row__sub">{[p.relation, CIRCLES[p.circle].label].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="row__side">
                    <span className="row__score">{p.score.goodForMe ?? "–"}</span>
                    <span className="row__sub">{VERDICTS[p.score.verdict].label}</span>
                    <span className="row__sub">{lastContactText(p.score)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="split__detail">
        <Outlet />
      </div>
    </section>
  );
}

export function PeopleIndexHint() {
  return <p className="muted detail__hint">Choose someone from the list to see their profile.</p>;
}
