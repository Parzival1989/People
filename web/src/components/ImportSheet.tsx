import { useEffect, useRef, useState } from "react";
import { api, errorMessage } from "../api";
import { CIRCLES, CIRCLE_ORDER } from "../format";
import { useData } from "../state";
import type { Circle, PersonInput } from "../types";
import { Sheet } from "./Sheet";

interface Candidate {
  name: string;
  exists: boolean;
  checked: boolean;
}

// ---- parsing ----

/** Names from a .vcf file (FN lines, falling back to N). */
export function parseVcard(text: string): string[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const names: string[] = [];
  for (const block of unfolded.split(/BEGIN:VCARD/i).slice(1)) {
    const fn = /^FN[^:]*:(.+)$/im.exec(block)?.[1]?.trim();
    if (fn) {
      names.push(fn);
      continue;
    }
    const n = /^N[^:]*:(.+)$/im.exec(block)?.[1]?.split(";").map((s) => s.trim());
    if (n) {
      const full = [n[1], n[0]].filter(Boolean).join(" ").trim();
      if (full) names.push(full);
    }
  }
  return names;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === ";") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

/** Names from a CSV with a Name column, or First/Last name columns, or just a first column. */
export function parseCsv(text: string): string[] {
  const rows = parseCsvRows(text.replace(/^﻿/, ""));
  if (rows.length === 0) return [];
  const head = rows[0]!.map((h) => h.trim().toLowerCase());
  const find = (...keys: string[]) => head.findIndex((h) => keys.includes(h));
  const full = find("name", "full name", "display name", "file as");
  const first = find("first name", "given name", "firstname");
  const last = find("last name", "family name", "surname", "lastname");
  const hasHeader = full >= 0 || first >= 0 || last >= 0;
  const body = hasHeader ? rows.slice(1) : rows;
  return body
    .map((r) => {
      if (full >= 0 && r[full]?.trim()) return r[full]!.trim();
      if (first >= 0 || last >= 0) return [r[first] ?? "", r[last] ?? ""].map((s) => s.trim()).filter(Boolean).join(" ");
      return (r[0] ?? "").trim();
    })
    .filter(Boolean);
}

type PickerContact = { name?: string[] };
type ContactsApi = { select: (props: string[], opts?: { multiple?: boolean }) => Promise<PickerContact[]> };
const contactsApi = (): ContactsApi | undefined => (navigator as unknown as { contacts?: ContactsApi }).contacts;

export function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { people, reload } = useData();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [circle, setCircle] = useState<Circle>("Peripheral");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canPick = typeof navigator !== "undefined" && !!contactsApi() && "ContactsManager" in window;

  useEffect(() => {
    if (!open) return;
    setCandidates([]);
    setError(null);
    setDone(null);
    setBusy(false);
  }, [open]);

  function load(names: string[]) {
    const existing = new Set((people ?? []).map((p) => p.name.trim().toLowerCase()));
    const seen = new Set<string>();
    const list: Candidate[] = [];
    for (const raw of names) {
      const name = raw.trim().slice(0, 120);
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      const exists = existing.has(key);
      list.push({ name, exists, checked: !exists });
    }
    setCandidates(list);
    setError(list.length === 0 ? "No names found in that file." : null);
  }

  async function pick() {
    try {
      const res = await contactsApi()!.select(["name"], { multiple: true });
      load(res.map((c) => c.name?.[0] ?? "").filter(Boolean));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5_000_000) {
      setError("That file is too large (5 MB maximum).");
      return;
    }
    const text = await file.text();
    load(/\.vcf$/i.test(file.name) || /BEGIN:VCARD/i.test(text.slice(0, 200)) ? parseVcard(text) : parseCsv(text));
  }

  async function run() {
    const chosen = candidates.filter((c) => c.checked);
    setBusy(true);
    setError(null);
    let added = 0;
    try {
      for (const c of chosen) {
        const body: PersonInput = { name: c.name, nickname: null, relation: null, circle, howWeMet: null, notes: null, cadenceDays: null };
        await api.post("/people", body);
        added++;
      }
      await reload();
      setDone(`Added ${added} ${added === 1 ? "person" : "people"}.`);
      setCandidates([]);
    } catch (e) {
      await reload();
      setError(`${errorMessage(e)} ${added} added before it stopped.`);
    } finally {
      setBusy(false);
    }
  }

  const chosenCount = candidates.filter((c) => c.checked).length;

  return (
    <Sheet open={open} onClose={onClose} title="Import people">
      <div className="form">
        {done ? (
          <>
            <p className="note">{done}</p>
            <div className="form__actions">
              <button className="btn btn--primary" onClick={onClose}>Done</button>
            </div>
          </>
        ) : candidates.length === 0 ? (
          <>
            <p className="note">
              Bring in names only. You'll rate each relationship yourself as you log interactions.
            </p>
            {canPick && <button className="btn btn--primary" onClick={pick}>Choose from phone contacts</button>}
            <button className={canPick ? "btn btn--quiet" : "btn btn--primary"} onClick={() => fileRef.current?.click()}>
              Upload a .vcf or .csv file
            </button>
            <input ref={fileRef} type="file" accept=".vcf,.csv,text/vcard,text/csv" hidden
              onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
            <p className="note note--small">
              Export contacts from Google Contacts, Outlook, iPhone or Android as vCard or CSV. Facebook, Messenger, Instagram and LinkedIn don't allow direct imports.
            </p>
            {error && <p className="form__error" role="alert">{error}</p>}
          </>
        ) : (
          <>
            <fieldset className="field">
              <legend className="field__label">Add them to</legend>
              <div className="chips">
                {CIRCLE_ORDER.map((c) => (
                  <label key={c} className={`chip${circle === c ? " chip--on" : ""}`}>
                    <input type="radio" name="import-circle" checked={circle === c} onChange={() => setCircle(c)} />
                    {CIRCLES[c].label}
                  </label>
                ))}
              </div>
            </fieldset>
            <ul className="import-list">
              {candidates.map((c, i) => (
                <li key={c.name}>
                  <label className="switch">
                    <input type="checkbox" checked={c.checked}
                      onChange={(e) => setCandidates((all) => all.map((x, j) => (j === i ? { ...x, checked: e.target.checked } : x)))} />
                    <span>{c.name}{c.exists && <em className="muted"> · already added</em>}</span>
                  </label>
                </li>
              ))}
            </ul>
            {error && <p className="form__error" role="alert">{error}</p>}
            <div className="form__actions">
              <button className="btn btn--quiet" onClick={() => setCandidates([])}>Back</button>
              <button className="btn btn--primary" onClick={run} disabled={busy || chosenCount === 0}>
                {busy ? "Adding…" : `Add ${chosenCount} ${chosenCount === 1 ? "person" : "people"}`}
              </button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
