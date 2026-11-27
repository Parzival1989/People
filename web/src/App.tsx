import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { UNAUTHORIZED_EVENT, api } from "./api";
import { Shell } from "./Shell";
import { InsightsPage } from "./pages/Insights";
import { Login } from "./pages/Login";
import { OrbitPage } from "./pages/Orbit";
import { PersonDetailPage } from "./pages/PersonDetail";
import { PeopleIndexHint, PeopleLayout } from "./pages/People";
import { SettingsPage } from "./pages/Settings";
import { DataProvider } from "./state";

type Auth = "checking" | "in" | "out";

export default function App() {
  const [auth, setAuth] = useState<Auth>("checking");

  useEffect(() => {
    api.get("/auth/me").then(() => setAuth("in")).catch(() => setAuth("out"));
    const out = () => setAuth("out");
    window.addEventListener(UNAUTHORIZED_EVENT, out);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, out);
  }, []);

  if (auth === "checking") return <div className="boot" aria-busy="true" />;
  if (auth === "out") return <Login onSignedIn={() => setAuth("in")} />;

  return (
    <DataProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<OrbitPage />} />
          <Route path="people" element={<PeopleLayout />}>
            <Route index element={<PeopleIndexHint />} />
            <Route path=":id" element={<PersonDetailPage />} />
          </Route>
          <Route path="time" element={<InsightsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  );
}
