import React, { useState } from "react";
import { api } from "../services/api.js";
import { formatDate } from "../utils.js";

const MAX_FINAL = 20000;

// One review. A draft is editable and can be approved. An approved review is
// read-only: the instructor's final text is shown on its own, and the model's
// original draft is kept separate underneath.
export default function ReviewCard({ review, onChanged, comparing, onToggleCompare, canCompare }) {
  const approved = review.status === "approved";
  const [text, setText] = useState(review.draftFeedback);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const edited = text !== review.draftFeedback;

  async function approve() {
    if (!text.trim()) return setError("The feedback cannot be blank.");
    if (text.length > MAX_FINAL) return setError("The feedback is longer than 20,000 characters.");
    // Approval is an explicit action: it releases this text as the final feedback.
    if (!window.confirm("Approve this feedback? Once approved it cannot be changed.")) return;
    setBusy(true); setError("");
    try {
      await api(`/reviews/${review._id}/approve`, "PATCH", { finalFeedback: text });
      onChanged();
    } catch (err) {
      setError(err.status === 409 ? "This review was already approved." : err.message);
      if (err.status === 409) onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={approved ? "review approved" : "review draft"}>
      <div className="review-head">
        <span className={`badge ${approved ? "review-approved" : "review-draft"}`}>{approved ? "Approved" : "Draft · not approved"}</span>
        <small className="muted">
          {approved ? `Approved ${formatDate(review.approvedAt)} · draft created ${formatDate(review.createdAt)}` : `Created ${formatDate(review.createdAt)}`}
        </small>
        {canCompare && (
          <label className="compare-toggle">
            <input type="checkbox" checked={comparing} onChange={onToggleCompare} /> Compare
          </label>
        )}
      </div>

      {approved ? (
        <>
          <h4>Approved feedback (final)</h4>
          <p className="plain final">{review.finalFeedback}</p>
          <details className="original">
            <summary>Original AI draft (kept separately)</summary>
            <p className="plain">{review.draftFeedback}</p>
          </details>
        </>
      ) : (
        <>
          <h4>AI draft. Edit it, then approve.</h4>
          <textarea rows={16} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} aria-label="Draft feedback" />
          <div className="actions">
            <button onClick={approve} disabled={busy || !text.trim()}>{busy ? "Approving…" : "Approve feedback"}</button>
            {edited && <button className="secondary" disabled={busy} onClick={() => setText(review.draftFeedback)}>Reset to AI draft</button>}
            <small className={text.length > MAX_FINAL ? "counter over" : "counter"}>
              {text.length.toLocaleString("en-US")} / 20,000{edited ? " · edited by you" : ""}
            </small>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
        </>
      )}
    </article>
  );
}
