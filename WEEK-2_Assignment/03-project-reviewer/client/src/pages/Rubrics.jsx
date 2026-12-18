import React, { useState } from "react";
import { api } from "../services/api.js";

const blank = () => ({ name: "", description: "" });

export default function Rubrics({ rubrics, reload }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState([blank(), blank()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const update = (index, field, value) =>
    setCriteria((list) => list.map((c, i) => (i === index ? { ...c, [field]: value } : c)));

  async function submit(event) {
    event.preventDefault();
    setError(""); setSaved("");
    const filled = criteria.filter((c) => c.name.trim() || c.description.trim());
    if (!title.trim()) return setError("Enter a title.");
    if (!instructions.trim()) return setError("Enter the assignment instructions.");
    if (!filled.length) return setError("Add at least one criterion.");
    if (filled.some((c) => !c.name.trim() || !c.description.trim())) return setError("Every criterion needs a name and a description.");
    setBusy(true);
    try {
      const rubric = await api("/rubrics", "POST", { title: title.trim(), assignmentInstructions: instructions.trim(), criteria: filled });
      setSaved(`Saved "${rubric.title}".`);
      setTitle(""); setInstructions(""); setCriteria([blank(), blank()]);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Rubrics</h1>
      <p className="lead">The rubric and the assignment instructions are what the AI reviewer judges against. They come from you, not from the student.</p>

      <section className="panel">
        <h2>New rubric</h2>
        <form onSubmit={submit} noValidate>
          <label className="field">
            <span>Title</span>
            <input value={title} maxLength={120} placeholder="e.g. Express REST API Project" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>Assignment instructions</span>
            <textarea rows={4} value={instructions} placeholder="What the students were asked to build…" onChange={(e) => setInstructions(e.target.value)} />
          </label>
          <h4>Criteria (names must be unique)</h4>
          {criteria.map((c, i) => (
            <div className="criterion-row" key={i}>
              <input aria-label={`Criterion ${i + 1} name`} value={c.name} maxLength={80} placeholder="Name, e.g. Validation" onChange={(e) => update(i, "name", e.target.value)} />
              <input aria-label={`Criterion ${i + 1} description`} value={c.description} maxLength={500} placeholder="What a good submission shows" onChange={(e) => update(i, "description", e.target.value)} />
              <button type="button" className="secondary small" disabled={criteria.length === 1} onClick={() => setCriteria((l) => l.filter((_, k) => k !== i))}>Remove</button>
            </div>
          ))}
          <div className="actions">
            <button type="button" className="secondary" disabled={criteria.length >= 10} onClick={() => setCriteria((l) => [...l, blank()])}>+ Add criterion</button>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
          {saved && <p role="status" className="ok">{saved}</p>}
          <div className="actions"><button disabled={busy}>{busy ? "Saving…" : "Save rubric"}</button></div>
        </form>
      </section>

      <h2 className="section-title">Saved rubrics</h2>
      {rubrics.length === 0 && <p className="muted">No rubrics yet. Create one above.</p>}
      <div className="cards">
        {rubrics.map((r) => (
          <article key={r._id} className="card">
            <h3>{r.title}</h3>
            <p className="plain muted">{r.assignmentInstructions}</p>
            <ol className="criteria">
              {r.criteria.map((c) => <li key={c.name}><b>{c.name}</b> {c.description}</li>)}
            </ol>
          </article>
        ))}
      </div>
    </>
  );
}
