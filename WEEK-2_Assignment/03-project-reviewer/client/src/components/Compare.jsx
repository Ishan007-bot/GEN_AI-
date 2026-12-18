import React from "react";
import { formatDate } from "../utils.js";

// Bonus: two AI drafts side by side. Read-only: comparing never changes a review,
// and an approved review is never overwritten by a newer draft.
export default function Compare({ reviews, onClose }) {
  // Oldest on the left, so the order reads as "first draft, second draft".
  const [left, right] = [...reviews].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  return (
    <section className="panel compare">
      <div className="panel-head">
        <h2>Compare drafts</h2>
        <button className="secondary small" onClick={onClose}>Close</button>
      </div>
      <div className="compare-grid">
        {[left, right].map((r, i) => (
          <div key={r._id}>
            <h4>{i === 0 ? "Earlier draft" : "Later draft"} · {formatDate(r.createdAt)} · {r.status}</h4>
            <p className="plain">{r.draftFeedback}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
