import { useRef, useState } from "react";
import { UNAUTHORIZED_EVENT, api, errorMessage } from "../api";
import { useData } from "../state";

export function SettingsPage() {
  const { reload } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function exportBackup() {
    setBusy(true);
    setMessage(null);
    try {
      const text = await api.text("/export");
      const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `people-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage({ ok: true, text: "Backup downloaded." });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function importBackup(file: File | undefined) {
    if (!file) return;
    if (mode === "replace" && !window.confirm("Replace everything in the app with this backup? Current data will be deleted.")) return;
    setBusy(true);
    setMessage(null);
    try {
      const json = await file.text();
      const r = await api.postRaw<{ people: number; newPeople: number; newEntries: number }>(`/import?mode=${mode}`, json);
      await reload();
      setMessage({ ok: true, text: `Imported ${r.people} people (${r.newPeople} new, ${r.newEntries} new entries).` });
    } catch (e) {
      setMessage({ ok: false, text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await api.post("/auth/logout").catch(() => undefined);
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  return (
    <section className="page page--narrow">
      <header className="page__head"><h1 className="page__title">Settings</h1></header>

      <section className="block">
        <h2 className="section-title">Backup</h2>
        <p className="muted">Everything is stored in your own database. Download a copy whenever you like.</p>
        <button className="btn btn--primary" onClick={exportBackup} disabled={busy}>Download backup</button>

        <h3 className="block__sub">Restore from a backup</h3>
        <div className="chips" role="radiogroup" aria-label="Import mode">
          <label className={`chip${mode === "merge" ? " chip--on" : ""}`}>
            <input type="radio" name="mode" checked={mode === "merge"} onChange={() => setMode("merge")} /> Merge with what's here
          </label>
          <label className={`chip${mode === "replace" ? " chip--on" : ""}`}>
            <input type="radio" name="mode" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace everything
          </label>
        </div>
        <button className="btn btn--quiet" onClick={() => fileRef.current?.click()} disabled={busy}>Choose backup file</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden
          onChange={(e) => { void importBackup(e.target.files?.[0]); e.target.value = ""; }} />
        {message && <p className={message.ok ? "note" : "form__error"} role="status">{message.text}</p>}
      </section>

      <section className="block">
        <h2 className="section-title">How scores work</h2>
        <details className="how">
          <summary>See the calculation</summary>
          <ul className="how__list">
            <li><b>Each interaction</b> gets three ratings from −2 to +2: how they treated you, how you treated them, and how you felt afterwards.</li>
            <li><b>Recent counts more.</b> An entry loses half its weight every 180 days, so old history fades.</li>
            <li><b>Good for me (0–100)</b> blends how they treat you and how you feel afterwards. 50 is neutral.</li>
            <li><b>Karma (−100 to +100)</b> is how kind the two of you are to each other, reduced when one side gives much more than the other.</li>
            <li><b>Verdict</b> needs at least 3 entries. Nurture: good for me 65+ and karma 25+. Step back: good for me under 35, or karma −25 or lower. Watch: good for me under 45, or negative karma. Everything else is Keep steady.</li>
            <li><b>Rhythm.</b> Inner circle 14 days, New 21 days, Peripheral 45 days, unless you set your own.</li>
          </ul>
          <p className="muted">These are your own ratings, so the scores reflect your view, not a judgment of anyone.</p>
        </details>
      </section>

      <section className="block">
        <h2 className="section-title">Account</h2>
        <button className="btn btn--quiet" onClick={signOut}>Sign out</button>
      </section>
    </section>
  );
}
