import React, { useCallback, useEffect, useState } from "react";
import { api } from "./services/api.js";
import Profiles from "./pages/Profiles.jsx";
import Practice from "./pages/Practice.jsx";
import History from "./pages/History.jsx";

const PAGES = ["Profiles", "Practice", "History"];
const remember = (key, value) => localStorage.setItem(key, value);

export default function App() {
  // The page and the selected profile survive a refresh.
  const [page, setPage] = useState(() => {
    const saved = localStorage.getItem("ip-page");
    return PAGES.includes(saved) ? saved : "Profiles";
  });
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem("ip-profile") || "");
  const [profiles, setProfiles] = useState(null); // null while loading
  const [loadError, setLoadError] = useState("");

  const loadProfiles = useCallback(async () => {
    setLoadError("");
    try {
      setProfiles(await api("/profiles"));
    } catch (err) {
      setLoadError(err.message);
      setProfiles((current) => current ?? []);
    }
  }, []);
  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  const go = (next) => { setPage(next); remember("ip-page", next); };
  const select = (id) => { setSelectedId(id); remember("ip-profile", id); };

  const list = profiles ?? [];
  const profile = list.find((p) => p._id === selectedId) ?? list[0] ?? null;

  function created(newProfile) {
    setProfiles((current) => [newProfile, ...(current ?? [])]);
    select(newProfile._id);
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">Interview<span>Prep</span></div>
        <nav aria-label="Pages">
          {PAGES.map((name) => (
            <button key={name} className={name === page ? "tab active" : "tab"} onClick={() => go(name)}>{name}</button>
          ))}
        </nav>
        <small className="model-note">AI interviewer and evaluator · Gemini</small>
      </header>
      <main>
        {loadError && (
          <p role="alert" className="error">
            {loadError} <button className="link" onClick={loadProfiles}>Retry</button>
          </p>
        )}
        {profiles === null && !loadError && <p className="muted">Loading profiles…</p>}
        {profiles !== null && page === "Profiles" && (
          <Profiles profiles={list} selectedId={profile?._id} onSelect={select} onCreated={created} goPractice={() => go("Practice")} />
        )}
        {profiles !== null && page === "Practice" && (
          <Practice profiles={list} profile={profile} onSelect={select} goProfiles={() => go("Profiles")} />
        )}
        {profiles !== null && page === "History" && (
          <History profiles={list} profile={profile} onSelect={select} goProfiles={() => go("Profiles")} />
        )}
      </main>
    </div>
  );
}
