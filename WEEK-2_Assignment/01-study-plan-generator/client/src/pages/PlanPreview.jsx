import React, { useRef, useState } from "react";
import { api } from "../services/api.js";

const MAX_CHARS = 50000;

// Preview → review/edit → confirm. The draft lives only in React state until the
// student confirms it; previewing or regenerating never writes to MongoDB.
export default function PlanPreview({ goals, reload }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Ignores a preview response that arrives after the student picked another goal.
  const latestRequest = useRef(0);

  const activeGoals = goals.filter((g) => g.status === "active");
  const goal = goals.find((g) => g._id === goalId);

  function clearDraft() {
    latestRequest.current += 1;
    setPreview(null);
    setDraft("");
  }

  function chooseGoal(id) {
    setGoalId(id);
    clearDraft();
    setError("");
    setNotice("");
  }

  async function generate() {
    const request = ++latestRequest.current;
    setBusy("preview");
    setError("");
    setNotice("");
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      if (request !== latestRequest.current) return;
      setPreview(data);
      setDraft(data.generatedPlan);
    } catch (err) {
      if (request === latestRequest.current) setError(err.message);
    } finally {
      if (request === latestRequest.current) setBusy("");
    }
  }

  async function confirm() {
    if (!draft.trim()) return setError("The plan cannot be blank.");
    if (draft.length > MAX_CHARS) return setError("The plan is longer than 50,000 characters.");
    setBusy("confirm");
    setError("");
    try {
      await api("/plans/confirm", "POST", {
        goalId: preview.goalId,
        goalVersion: preview.goalVersion,
        previewId: preview.previewId,
        generatedPlan: draft,
      });
      clearDraft();
      setNotice("Plan saved. It now appears in your plans below.");
      await reload().catch(() => {});
    } catch (err) {
      if (err.status === 409) {
        clearDraft();
        setError("This goal was edited after the preview. Generate a new preview before saving.");
      } else {
        setError(err.message);
      }
    } finally {
      setBusy("");
    }
  }

  const edited = preview && draft !== preview.generatedPlan;

  return (
    <section className="panel plan-preview">
      <h2>✨ Generate a plan with AI</h2>
      <p className="hint">
        Preview a plan for one of your goals. Nothing is saved until you confirm, and you can edit the draft first.
      </p>
      <div className="formgrid">
        <label>
          Study goal
          <select value={goalId} disabled={!!busy} onChange={(e) => chooseGoal(e.target.value)}>
            <option value="">Select a goal</option>
            {activeGoals.map((g) => (
              <option key={g._id} value={g._id}>
                {g.subject} · due {g.deadline.slice(0, 10)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      {!preview ? (
        <div className="actions">
          <button type="button" disabled={!goalId || !!busy} onClick={generate}>
            {busy === "preview" ? "Generating preview…" : "Preview plan"}
          </button>
        </div>
      ) : (
        <div className="draft">
          <div className="preview-meta">
            <span className="tag">Preview · not saved</span>
            <strong>{preview.days} {preview.days === 1 ? "day" : "days"}</strong>
            <span>· {preview.availableHours} hours total</span>
            {goal && <span>· {goal.hoursPerDay} h/day · due {goal.deadline.slice(0, 10)}</span>}
            {edited && <span className="tag">Edited by you</span>}
          </div>
          <label>
            Draft plan (review and edit before saving)
            <textarea
              value={draft}
              disabled={!!busy}
              onChange={(e) => setDraft(e.target.value)}
              rows={16}
            />
          </label>
          <small className={draft.length > MAX_CHARS ? "over" : ""}>
            {draft.length.toLocaleString("en-US")} / 50,000 characters
          </small>
          <div className="actions">
            <button type="button" disabled={!!busy} onClick={confirm}>
              {busy === "confirm" ? "Saving…" : "Confirm & save"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!!busy}
              onClick={() => {
                if (!edited || window.confirm("Discard your edits and generate a new draft?")) generate();
              }}
            >
              {busy === "preview" ? "Regenerating…" : "Regenerate"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!!busy}
              onClick={() => { clearDraft(); setError(""); }}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
