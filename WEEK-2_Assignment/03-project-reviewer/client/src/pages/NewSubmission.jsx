import React, { useState } from "react";
import { api } from "../services/api.js";

const MAX_SUMMARY = 5000;
const MAX_CODE = 20000;

export default function NewSubmission({ rubrics, onCreated, goRubrics }) {
  const [rubricId, setRubricId] = useState(rubrics[0]?._id ?? "");
  const [projectName, setProjectName] = useState("");
  const [summary, setSummary] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!rubrics.length) {
    return (
      <section className="panel empty">
        <h2>Create a rubric first</h2>
        <p className="muted">A submission is reviewed against a rubric.</p>
        <button onClick={goRubrics}>Create a rubric</button>
      </section>
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!projectName.trim()) return setError("Enter a project name.");
    if (!summary.trim()) return setError("Enter the student's summary.");
    setBusy(true);
    try {
      // codeExcerpt is optional: a blank box sends nothing.
      const body = { rubricId, projectName: projectName.trim(), summary: summary.trim() };
      if (code.trim()) body.codeExcerpt = code;
      onCreated(await api("/submissions", "POST", body));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <>
      <h1>New submission</h1>
      <p className="lead">Enter a student's summary and, optionally, selected code. Use synthetic data only.</p>
      <section className="panel">
        <form onSubmit={submit} noValidate>
          <div className="grid2">
            <label className="field">
              <span>Rubric</span>
              <select value={rubricId} onChange={(e) => setRubricId(e.target.value)}>
                {rubrics.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Project name</span>
              <input value={projectName} maxLength={120} placeholder="e.g. Library Book API" onChange={(e) => setProjectName(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Summary <em className={summary.length > MAX_SUMMARY ? "counter over" : "counter"}>{summary.length.toLocaleString("en-US")} / 5,000</em></span>
            <textarea rows={5} value={summary} placeholder="What the student says they built…" onChange={(e) => setSummary(e.target.value)} />
          </label>
          <label className="field">
            <span>Code excerpt (optional) <em className={code.length > MAX_CODE ? "counter over" : "counter"}>{code.length.toLocaleString("en-US")} / 20,000</em></span>
            <textarea className="mono" rows={10} value={code} placeholder="Selected code from the project. Leave blank for a summary-only submission." onChange={(e) => setCode(e.target.value)} />
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <div className="actions">
            <button disabled={busy || summary.length > MAX_SUMMARY || code.length > MAX_CODE}>{busy ? "Saving…" : "Save submission"}</button>
          </div>
        </form>
      </section>
    </>
  );
}
