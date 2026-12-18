import React from "react";
import { splitFeedback, formatDate } from "./utils.js";

export function ProfilePicker({ profiles, profile, onSelect, disabled }) {
  return (
    <label className="field">
      <span>Interview profile</span>
      <select value={profile?._id ?? ""} disabled={disabled} onChange={(e) => onSelect(e.target.value)}>
        {profiles.map((p) => (
          <option key={p._id} value={p._id}>{p.role} · {p.experienceLevel} · {p.topics.join(", ")}</option>
        ))}
      </select>
    </label>
  );
}

export function NoProfiles({ goProfiles }) {
  return (
    <section className="panel empty">
      <h2>No interview profiles yet</h2>
      <p className="muted">Create a profile first. Questions and feedback are tied to it.</p>
      <button onClick={goProfiles}>Create a profile</button>
    </section>
  );
}

export function LevelTag({ level }) {
  return <span className={`tag level-${level.toLowerCase()}`}>{level}</span>;
}

// The evaluator writes four labelled sections. Show them as sections when the
// text has that shape, and unchanged otherwise.
export function Feedback({ text }) {
  const sections = splitFeedback(text);
  if (!sections) return <p className="plain">{text}</p>;
  return (
    <div className="feedback">
      {sections.map((s) => (
        <div key={s.heading} className={s.heading === "Correctness" ? "fb-section primary" : "fb-section"}>
          <h4>{s.heading}</h4>
          <p className="plain">{s.body}</p>
        </div>
      ))}
    </div>
  );
}

export function ReviewCard({ review, highlight = false }) {
  return (
    <article className={highlight ? "review highlight" : "review"}>
      <div className="review-head">
        <span className={`tag rubric-${review.rubricType}`}>{review.rubricType === "coding" ? "Coding rubric" : "Conceptual rubric"}</span>
        <small className="muted">{formatDate(review.createdAt)}</small>
      </div>
      <h3 className="q">{review.question}</h3>
      <details className="answer" open={highlight}>
        <summary>Your answer</summary>
        <p className="plain">{review.answer}</p>
      </details>
      <Feedback text={review.feedback} />
    </article>
  );
}
