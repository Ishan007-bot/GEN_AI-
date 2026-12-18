import React, { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";
import { formatDate, reviewLabel } from "../utils.js";
import ReviewCard from "../components/ReviewCard.jsx";
import Compare from "../components/Compare.jsx";

export default function Dashboard({ submissions, selectedId, onSelect, reload, goNew }) {
  const selected = submissions.find((s) => s._id === selectedId) ?? submissions[0] ?? null;
  const id = selected?._id;

  const [reviews, setReviews] = useState(null); // null while loading
  const [reviewsError, setReviewsError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [compareIds, setCompareIds] = useState([]);

  const loadReviews = useCallback(() => {
    if (!id) return () => {};
    let cancelled = false;
    api(`/submissions/${id}/reviews`)
      .then((data) => { if (!cancelled) { setReviews(data); setReviewsError(""); } })
      .catch((err) => { if (!cancelled) { setReviews([]); setReviewsError(err.message); } });
    return () => { cancelled = true; };
  }, [id]);

  // Switching submission resets everything that belongs to the previous one.
  useEffect(() => {
    setReviews(null); setGenError(""); setCompareIds([]);
    return loadReviews();
  }, [loadReviews]);

  async function generate() {
    setGenerating(true); setGenError("");
    const requestedFor = id;
    try {
      const draft = await api(`/submissions/${id}/reviews`, "POST");
      if (requestedFor === id) setReviews((current) => [draft, ...(current ?? [])]);
      reload();
    } catch (err) {
      setGenError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  // After an approval (or a 409) re-read the truth from the server.
  const refresh = () => { loadReviews(); reload(); };

  function toggleCompare(reviewId) {
    setCompareIds((current) =>
      current.includes(reviewId) ? current.filter((x) => x !== reviewId) : [...current, reviewId].slice(-2));
  }

  if (!submissions.length) {
    return (
      <section className="panel empty">
        <h2>No submissions yet</h2>
        <p className="muted">Create a rubric, then add a student submission to review.</p>
        <button onClick={goNew}>Add a submission</button>
      </section>
    );
  }

  const compared = (reviews ?? []).filter((r) => compareIds.includes(r._id));

  return (
    <div className="split">
      <aside className="list" aria-label="Submissions">
        <h2>Submissions</h2>
        {submissions.map((s) => {
          const label = reviewLabel(s.reviewSummary);
          return (
            <button key={s._id} className={s._id === id ? "item selected" : "item"} onClick={() => onSelect(s._id)}>
              <span className="item-title">{s.projectName}</span>
              <span className="item-sub">{s.rubricTitle ?? "Rubric missing"}</span>
              <span className="badges">
                <span className={`badge status-${s.status}`}>{s.status}</span>
                <span className={`badge review-${label.tone}`}>{label.text}</span>
              </span>
            </button>
          );
        })}
        <button className="secondary" onClick={goNew}>+ New submission</button>
      </aside>

      <section className="detail">
        <div className="panel">
          <div className="panel-head">
            <h1>{selected.projectName}</h1>
            <span className={`badge status-${selected.status}`}>{selected.status}</span>
          </div>
          <p className="muted">Rubric: <b>{selected.rubricTitle ?? "missing"}</b> · submitted {formatDate(selected.createdAt)}</p>
          <h4>Student summary</h4>
          <p className="plain">{selected.summary}</p>
          <h4>Code excerpt</h4>
          {selected.codeExcerpt
            ? <pre className="code">{selected.codeExcerpt}</pre>
            : <p className="notice">No code excerpt was supplied. The reviewer can only judge what the summary says.</p>}
          <div className="actions">
            <button onClick={generate} disabled={generating}>{generating ? "Generating draft…" : "Generate draft"}</button>
            {generating && <small className="muted">The AI reviewer is reading the submission. This can take 10–20 seconds.</small>}
          </div>
          {genError && <p role="alert" className="error">{genError}</p>}
        </div>

        <h2 className="section-title">Reviews</h2>
        {reviewsError && <p role="alert" className="error">{reviewsError} <button className="link" onClick={refresh}>Retry</button></p>}
        {reviews === null && !reviewsError && <p className="muted">Loading reviews…</p>}
        {reviews !== null && reviews.length === 0 && !reviewsError && (
          <p className="muted">No reviews yet. Generate a draft to start. Nothing is released until you approve it.</p>
        )}
        {compared.length === 2 && <Compare reviews={compared} onClose={() => setCompareIds([])} />}
        {reviews?.map((r) => (
          <ReviewCard key={r._id} review={r} onChanged={refresh}
            comparing={compareIds.includes(r._id)} onToggleCompare={() => toggleCompare(r._id)}
            canCompare={reviews.length > 1} />
        ))}
      </section>
    </div>
  );
}
