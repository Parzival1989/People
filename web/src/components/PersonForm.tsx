import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api";
import { CIRCLES, CIRCLE_ORDER } from "../format";
import { useData } from "../state";
import type { Circle, PersonInput, PersonView } from "../types";
import { Sheet } from "./Sheet";

const RELATIONS = ["Family", "Partner", "Friend", "Colleague", "Neighbour", "Client", "Other"];

export function PersonForm({ open, onClose, person }: {
  open: boolean;
  onClose: () => void;
  person?: PersonView;
}) {
  const { reload } = useData();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [relation, setRelation] = useState("");
  const [circle, setCircle] = useState<Circle>("Peripheral");
  const [howWeMet, setHowWeMet] = useState("");
  const [notes, setNotes] = useState("");
  const [cadence, setCadence] = useState("");
  const [archived, setArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    setConfirmDelete(false);
    setName(person?.name ?? "");
    setNickname(person?.nickname ?? "");
    setRelation(person?.relation ?? "");
    setCircle(person?.circle ?? "Peripheral");
    setHowWeMet(person?.howWeMet ?? "");
    setNotes(person?.notes ?? "");
    setCadence(person?.cadenceDays?.toString() ?? "");
    setArchived(person?.archived ?? false);
  }, [open, person]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body: PersonInput = {
      name: name.trim(),
      nickname: nickname.trim() || null,
      relation: relation.trim() || null,
      circle,
      howWeMet: howWeMet.trim() || null,
      notes: notes.trim() || null,
      cadenceDays: cadence ? Number(cadence) : null,
      archived,
    };
    try {
      if (person) {
        await api.put(`/people/${person.id}`, body);
        await reload();
        onClose();
      } else {
        const created = await api.post<PersonView>("/people", body);
        await reload();
        onClose();
        navigate(`/people/${created.id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!person) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await api.del(`/people/${person.id}`);
      await reload();
      onClose();
      navigate("/people");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={person ? `Edit ${person.name}` : "Add a person"}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="field__label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoComplete="off" />
        </label>

        <div className="field-row">
          <label className="field">
            <span className="field__label">Nickname (optional)</span>
            <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={80} autoComplete="off" />
          </label>
          <label className="field">
            <span className="field__label">Relationship</span>
            <input value={relation} onChange={(e) => setRelation(e.target.value)} maxLength={60}
              list="relations" placeholder="Friend, sister, coworker…" autoComplete="off" />
            <datalist id="relations">{RELATIONS.map((r) => <option key={r} value={r} />)}</datalist>
          </label>
        </div>

        <fieldset className="field">
          <legend className="field__label">Which circle are they in?</legend>
          <div className="choice-list">
            {CIRCLE_ORDER.map((c) => (
              <label key={c} className={`choice${circle === c ? " choice--on" : ""}`}>
                <input type="radio" name="circle" checked={circle === c} onChange={() => setCircle(c)} />
                <span className="choice__title">{CIRCLES[c].label}</span>
                <span className="choice__hint">{CIRCLES[c].hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="field__label">How did you meet? (optional)</span>
          <input value={howWeMet} onChange={(e) => setHowWeMet(e.target.value)} maxLength={500} autoComplete="off" />
        </label>

        <label className="field">
          <span className="field__label">Notes (optional)</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
        </label>

        <label className="field">
          <span className="field__label">Be in touch every (days, optional)</span>
          <input type="number" inputMode="numeric" min={1} max={730} value={cadence}
            onChange={(e) => setCadence(e.target.value)}
            placeholder={`Default: ${circle === "Inner" ? 14 : circle === "New" ? 21 : 45}`} />
        </label>

        {person && (
          <label className="switch">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            <span>Archive (hide from the map and insights, keep the history)</span>
          </label>
        )}

        {error && <p className="form__error" role="alert">{error}</p>}
        <div className="form__actions">
          {person && (
            <button type="button" className="btn btn--danger" onClick={remove} disabled={busy}>
              {confirmDelete ? "Tap again to delete for good" : "Delete person"}
            </button>
          )}
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Saving…" : person ? "Save changes" : "Add person"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
