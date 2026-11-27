import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, errorMessage } from "./api";
import type { InteractionView, PersonView } from "./types";

interface DataState {
  people: PersonView[] | null;
  error: string | null;
  /** Bumps after any change, so detail pages know to refetch. */
  version: number;
  reload: () => Promise<void>;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<PersonView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    try {
      setPeople(await api.get<PersonView[]>("/people"));
      setError(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(() => ({ people, error, version, reload }), [people, error, version, reload]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const v = useContext(DataContext);
  if (!v) throw new Error("useData must be used inside DataProvider");
  return v;
}

interface UiActions {
  openLog: (personId?: string, entry?: InteractionView) => void;
  openPerson: (person?: PersonView) => void;
  openImport: () => void;
}

export const UiContext = createContext<UiActions | null>(null);

export function useUi(): UiActions {
  const v = useContext(UiContext);
  if (!v) throw new Error("useUi must be used inside the app shell");
  return v;
}
