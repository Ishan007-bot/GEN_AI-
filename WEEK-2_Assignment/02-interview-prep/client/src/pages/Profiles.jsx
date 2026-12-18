import React, { useState } from "react";
import { api } from "../services/api.js";
import { LevelTag } from "../components.jsx";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];

export default function Profiles({ profiles, selectedId, onSelect, onCreated, goPractice }) {
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("Intermediate");
  const [topicsText, setTopicsText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Topics are typed as a comma-separated list.
  const topics = topicsText.split(",").map((t) => t.trim()).filter(Boolean);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!role.trim()) return setError("Enter a role.");
    if (!topics.length) return setError("Enter at least one topic.");
    if (topics.length > 15) return setError("Use at most 15 topics.");
    setBusy(true);
    try {
      const profile = await api("/profiles", "POST", { role: role.trim(), experienceLevel: level, topics });
      onCreated(profile);
      setRole("");
      setTopicsText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Interview profiles</h1>
      <p className="lead">A profile holds the role, experience level and topics you want to practise. Every question set and review is saved against one.</p>

      <section className="panel">
        <h2>New profile</h2>
        <form onSubmit={submit} noValidate>
          <div className="grid2">
            <label className="field">
              <span>Role</span>
              <input value={role} maxLength={100} placeholder="e.g. Frontend Developer" onChange={(e) => setRole(e.target.value)} />
            </label>
            <label className="field">
              <span>Experience level</span>
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span>Topics (comma separated)</span>
            <input value={topicsText} placeholder="e.g. JavaScript, React, browser APIs" onChange={(e) => setTopicsText(e.target.value)} />
          </label>
          {topics.length > 0 && (
            <div className="chips" aria-label="Topics preview">
              {topics.map((t, i) => <span className="chip" key={i}>{t}</span>)}
            </div>
          )}
          {error && <p role="alert" className="error">{error}</p>}
          <div className="actions">
            <button disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
          </div>
        </form>
      </section>

      <h2 className="section-title">Saved profiles</h2>
      {profiles.length === 0 && <p className="muted">No profiles yet. Create your first one above.</p>}
      <div className="cards">
        {profiles.map((p) => (
          <article key={p._id} className={p._id === selectedId ? "card selected" : "card"}>
            <div className="card-head">
              <h3>{p.role}</h3>
              <LevelTag level={p.experienceLevel} />
            </div>
            <div className="chips">{p.topics.map((t, i) => <span className="chip" key={i}>{t}</span>)}</div>
            <div className="actions">
              <button className="secondary" onClick={() => { onSelect(p._id); goPractice(); }}>Practise this profile</button>
              {p._id === selectedId && <small className="muted">Selected</small>}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
