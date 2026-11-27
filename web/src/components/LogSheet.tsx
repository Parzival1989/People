import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import { ENERGY_LABELS, KINDS, MINE_LABELS, THEIR_LABELS, dateInputToIso, toDateInput } from "../format";
import { useData } from "../state";
import type { InteractionInput, InteractionView, Kind } from "../types";
import { RatingGroup } from "./RatingGroup";
import { Sheet } from "./Sheet";

export function LogSheet({ open, onClose, personId, entry }: {
  open: boolean;
  onClose: () => void;
  personId?: string;
  entry?: InteractionView;
}) {
  const { people, reload } = useData();
  const sorted = useMemo(() => [...(people ?? [])].filter((p) => !p.archived || p.id === personId)
    .sort((a, b) => a.name.localeCompare(b.name)), [people, personId]);

  const [who, setWho] = useState("");
  const [date, setDate] = useState(toDateInput(new Date()));
  const [kind, setKind] = useState<Kind>("Meetup");
  const [their, setTheir] = useState(0);
  const [mine, setMine] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset the form each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    setWho(entry?.personId ?? personId ?? "");
    setDate(toDateInput(entry ? new Date(entry.occurredAt) : new Date()));
    setKind(entry?.kind ?? "Meetup");
    setTheir(entry?.theirTreatment ?? 0);
    setMine(entry?.myTreatment ?? 0);
    setEnergy(entry?.energy ?? 0);
    setNote(entry?.note ?? "");
  }, [open, entry, personId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!who) {
      setError("Choose who this was with.");
      return;
    }
    setBusy(true);
    setError(null);
    const body: InteractionInput = {
      occurredAt: dateInputToIso(date), kind, theirTreatment: their, myTreatment: mine, energy,
      note: note.trim() || null,
    };
    try {
      if (entry) await api.put(`/interactions/${entry.id}`, body);
      else await api.post(`/people/${who}/interactions`, body);
      await reload();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={entry ? "Edit interaction" : "Log an interaction"}>
      <form className="form" onSubmit={submit}>
        {!entry && (
          <label className="field">
            <span className="field__label">Who was it with?</span>
            <select value={who} onChange={(e) => setWho(e.target.value)} required>
              <option value="" disabled>Choose a person</option>
              {sorted.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}

        <label className="field">
          <span className="field__label">Date</span>
          <input type="date" value={date} max={toDateInput(new Date())} onChange={(e) => setDate(e.target.value)} required />
        </label>

        <fieldset className="field">
          <legend className="field__label">What kind?</legend>
          <div className="chips">
            {KINDS.map((k) => (
              <label key={k} className={`chip${kind === k ? " chip--on" : ""}`}>
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
                {k}
              </label>
            ))}
          </div>
        </fieldset>

        <RatingGroup legend="They treated me:" labels={THEIR_LABELS} value={their} onChange={setTheir} />
        <RatingGroup legend="I treated them:" labels={MINE_LABELS} value={mine} onChange={setMine} />
        <RatingGroup legend="Afterwards I felt:" labels={ENERGY_LABELS} value={energy} onChange={setEnergy} />

        <label className="field">
          <span className="field__label">What happened? (optional)</span>
          <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="A line or two you'll recognise later" />
        </label>

        {error && <p className="form__error" role="alert">{error}</p>}
        <div className="form__actions">
          <button type="button" className="btn btn--quiet" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Saving…" : entry ? "Save changes" : "Save interaction"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
