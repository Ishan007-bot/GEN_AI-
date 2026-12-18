import React, { useCallback, useEffect, useState } from "react";
import { api } from "./services/api.js";
import Dashboard from "./pages/Dashboard.jsx";
import Rubrics from "./pages/Rubrics.jsx";
import NewSubmission from "./pages/NewSubmission.jsx";

const PAGES = ["Dashboard", "Rubrics", "New submission"];

export default function App() {
  // The page and the selected submission survive a refresh.
  const [page, setPage] = useState(() => {
    const saved = localStorage.getItem("pr-page");
    return PAGES.includes(saved) ? saved : "Dashboard";
  });
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem("pr-submission") || "");
  const [rubrics, setRubrics] = useState(null); // null while loading
  const [submissions, setSubmissions] = useState(null);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const [r, s] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(r);
      setSubmissions(s);
    } catch (err) {
      setLoadError(err.message);
      setRubrics((c) => c ?? []);
      setSubmissions((c) => c ?? []);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const go = (next) => { setPage(next); localStorage.setItem("pr-page", next); };
  const select = (id) => { setSelectedId(id); localStorage.setItem("pr-submission", id); };
  const loading = rubrics === null || submissions === null;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">Project<span>Review</span></div>
        <nav aria-label="Pages">
          {PAGES.map((name) => (
            <button key={name} className={name === page ? "tab active" : "tab"} onClick={() => go(name)}>{name}</button>
          ))}
        </nav>
        <small className="model-note">AI drafts · instructor approves</small>
      </header>
      <main>
        {loadError && (
          <p role="alert" className="error">{loadError} <button className="link" onClick={load}>Retry</button></p>
        )}
        {loading && !loadError && <p className="muted">Loading…</p>}
        {!loading && page === "Dashboard" && (
          <Dashboard submissions={submissions} selectedId={selectedId} onSelect={select} reload={load} goNew={() => go("New submission")} />
        )}
        {!loading && page === "Rubrics" && <Rubrics rubrics={rubrics} reload={load} />}
        {!loading && page === "New submission" && (
          <NewSubmission rubrics={rubrics} goRubrics={() => go("Rubrics")}
            onCreated={(s) => { select(s._id); go("Dashboard"); load(); }} />
        )}
      </main>
    </div>
  );
}
