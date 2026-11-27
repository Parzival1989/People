import { useMemo, useState, type ReactNode } from "react";
import { NavLink, Outlet, useMatch } from "react-router-dom";
import { ImportSheet } from "./components/ImportSheet";
import { Logo, OrbitIcon, PeopleIcon, PlusIcon, SlidersIcon, TimeIcon } from "./components/Icons";
import { LogSheet } from "./components/LogSheet";
import { PersonForm } from "./components/PersonForm";
import { UiContext, useData } from "./state";
import type { InteractionView, PersonView } from "./types";

const NAV: { to: string; label: string; icon: ReactNode; end?: boolean }[] = [
  { to: "/", label: "Orbit", icon: <OrbitIcon />, end: true },
  { to: "/people", label: "People", icon: <PeopleIcon /> },
  { to: "/time", label: "Time", icon: <TimeIcon /> },
  { to: "/settings", label: "Settings", icon: <SlidersIcon /> },
];

export function Shell() {
  const { people, error, reload } = useData();
  const detailMatch = useMatch("/people/:id");
  const [log, setLog] = useState<{ open: boolean; personId?: string; entry?: InteractionView }>({ open: false });
  const [form, setForm] = useState<{ open: boolean; person?: PersonView }>({ open: false });
  const [importOpen, setImportOpen] = useState(false);

  const ui = useMemo(() => ({
    openLog: (personId?: string, entry?: InteractionView) => setLog({ open: true, personId, entry }),
    openPerson: (person?: PersonView) => setForm({ open: true, person }),
    openImport: () => setImportOpen(true),
  }), []);

  const currentPersonId = detailMatch?.params.id;

  return (
    <UiContext.Provider value={ui}>
      <div className="app">
        <aside className="rail">
          <div className="rail__brand"><Logo size={32} /><span className="rail__name">People</span></div>
          <nav aria-label="Main" className="rail__nav">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `rail__link${isActive ? " rail__link--on" : ""}`}>
                {n.icon}<span>{n.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="rail__actions">
            <button className="btn btn--primary btn--block" onClick={() => ui.openLog(currentPersonId)}>Log interaction</button>
            <button className="btn btn--quiet btn--block" onClick={() => ui.openPerson()}>Add person</button>
          </div>
        </aside>

        <main className="main">
          {people === null ? (
            error ? (
              <div className="empty" role="alert">
                <h2 className="empty__title">Couldn't load your people</h2>
                <p className="empty__text">{error}</p>
                <button className="btn btn--primary" onClick={() => void reload()}>Try again</button>
              </div>
            ) : <p className="muted">Loading…</p>
          ) : <Outlet />}
        </main>

        <nav aria-label="Main" className="tabbar">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `tabbar__link${isActive ? " tabbar__link--on" : ""}`}>
              {n.icon}<span>{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <button className="fab" aria-label="Log interaction" onClick={() => ui.openLog(currentPersonId)}>
          <PlusIcon />
        </button>
      </div>

      <LogSheet open={log.open} personId={log.personId} entry={log.entry}
        onClose={() => setLog((s) => ({ ...s, open: false }))} />
      <PersonForm open={form.open} person={form.person} onClose={() => setForm((s) => ({ ...s, open: false }))} />
      <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
    </UiContext.Provider>
  );
}
