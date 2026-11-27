import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, errorMessage } from "../api";
import { BackIcon } from "../components/Icons";
import { VerdictTag } from "../components/VerdictTag";
import {
  CIRCLES, TREND_TEXT, VERDICTS, balanceText, formatDate, lastContactText, signed,
} from "../format";
import { useData, useUi } from "../state";
import type { InteractionView, PersonDetail } from "../types";

function Trendline({ entries }: { entries: InteractionView[] }) {
  const pts = useMemo(() => [...entries]
    .sort((a, b) => +new Date(a.occurredAt) - +new Date(b.occurredAt))
    .map((e) => ({ t: +new Date(e.occurredAt), v: (e.theirTreatment + e.energy) / 2 })), [entries]);
  if (pts.length < 2) return null;

  const W = 320, H = 84, P = 10;
  const t0 = pts[0]!.t, t1 = pts[pts.length - 1]!.t;
  const x = (t: number) => P + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v + 2) / 4) * (H - 2 * P);
  return (
    <figure className="trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="How good this relationship has been for you over time, from your entries">
        <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} className="trend__zero" />
        <polyline className="trend__line" fill="none"
          points={pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")} />
        {pts.map((p, i) => (
          <circle key={i} cx={x(p.t)} cy={y(p.v)} r={3.2} className={p.v < 0 ? "trend__dot trend__dot--low" : "trend__dot"} />
        ))}
      </svg>
      <figcaption className="muted">How good each interaction was for you, oldest to newest</figcaption>
    </figure>
  );
}

export function PersonDetailPage() {
  const { id } = useParams();
  const { version, reload } = useData();
  const ui = useUi();
  const [detail, setDetail] = useState<PersonDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api.get<PersonDetail>(`/people/${id}`)
      .then((d) => { if (alive) { setDetail(d); setError(null); } })
      .catch((e) => { if (alive) setError(errorMessage(e)); });
    return () => { alive = false; };
  }, [id, version]);

  const current = detail && detail.person.id === id ? detail : null;

  async function removeEntry(entryId: string) {
    if (pendingDelete !== entryId) {
      setPendingDelete(entryId);
      return;
    }
    try {
      await api.del(`/interactions/${entryId}`);
      setPendingDelete(null);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const back = <Link to="/people" className="back"><BackIcon /> People</Link>;

  if (error && !current) {
    return <div className="detail">{back}<p className="form__error" role="alert">{error}</p></div>;
  }
  if (!current) return <div className="detail">{back}<p className="muted">Loading…</p></div>;

  const { person: p, interactions } = current;
  const s = p.score;

  return (
    <article className="detail">
      {back}
      <header className="detail__head">
        <div>
          <h1 className="detail__name">{p.name}</h1>
          <p className="muted">
            {[p.nickname && `“${p.nickname}”`, p.relation, CIRCLES[p.circle].label, p.archived && "Archived"]
              .filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="detail__actions">
          <button className="btn btn--primary" onClick={() => ui.openLog(p.id)}>Log interaction</button>
          <button className="btn btn--quiet" onClick={() => ui.openPerson(p)}>Edit</button>
        </div>
      </header>

      <section className="verdict" aria-label="Verdict">
        <VerdictTag verdict={s.verdict} />
        <p className="verdict__text">{VERDICTS[s.verdict].blurb}</p>
        <p className="muted">
          {s.verdict === "unknown" ? `${s.count} of 3 entries so far.` : `${TREND_TEXT[s.trend]}.`}
          {s.confidence === "medium" && " Confidence: medium."}
          {s.confidence === "low" && s.count > 0 && " Confidence: low."}
        </p>
      </section>

      <dl className="stats">
        <div><dt>Good for me</dt><dd>{s.goodForMe ?? "–"}<small>out of 100</small></dd></div>
        <div><dt>Karma</dt><dd>{s.karma ?? "–"}<small>mutual kindness</small></dd></div>
        <div><dt>Balance</dt><dd className="stats__text">{balanceText(s.balance, s.count)}</dd></div>
        <div><dt>Last contact</dt><dd className="stats__text">{lastContactText(s)}</dd></div>
      </dl>
      {s.count > 0 && (
        <p className="muted detail__avg">
          Averages (recent entries count more): they treat you {signed(Math.round(s.their * 10) / 10)}, you treat them {signed(Math.round(s.mine * 10) / 10)}, you feel {signed(Math.round(s.energy * 10) / 10)} afterwards. Aim to be in touch every {p.cadenceEffective} days.
        </p>
      )}

      <Trendline entries={interactions} />

      {(p.howWeMet || p.notes) && (
        <section className="detail__notes">
          {p.howWeMet && <p><strong>How you met.</strong> {p.howWeMet}</p>}
          {p.notes && <p className="detail__prewrap">{p.notes}</p>}
        </section>
      )}

      <section aria-labelledby="timeline-h">
        <h2 id="timeline-h" className="section-title">History</h2>
        {interactions.length === 0 ? (
          <p className="muted">Nothing logged yet. After you next spend time with {p.name.split(" ")[0]}, log how it went.</p>
        ) : (
          <ol className="timeline">
            {interactions.map((i) => (
              <li key={i.id} className="entry">
                <div className="entry__top">
                  <span className="entry__date">{formatDate(i.occurredAt)}</span>
                  <span className="entry__kind">{i.kind}</span>
                </div>
                <div className="entry__ratings" aria-label="Ratings">
                  <span>They treated me <b>{signed(i.theirTreatment)}</b></span>
                  <span>I treated them <b>{signed(i.myTreatment)}</b></span>
                  <span>I felt <b>{signed(i.energy)}</b></span>
                </div>
                {i.note && <p className="entry__note">{i.note}</p>}
                <div className="entry__actions">
                  <button className="link-btn" onClick={() => ui.openLog(p.id, i)}>Edit</button>
                  <button className="link-btn link-btn--danger" onClick={() => removeEntry(i.id)}>
                    {pendingDelete === i.id ? "Tap again to delete" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
}
