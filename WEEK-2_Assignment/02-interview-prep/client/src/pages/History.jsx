import React, { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";
import { ProfilePicker, NoProfiles, ReviewCard, LevelTag } from "../components.jsx";

export default function History({ profiles, profile, onSelect, goProfiles }) {
  const [reviews, setReviews] = useState(null); // null while loading
  const [error, setError] = useState("");
  const profileId = profile?._id;

  const load = useCallback(() => {
    if (!profileId) return () => {};
    let cancelled = false;
    setReviews(null); setError("");
    api(`/profiles/${profileId}/reviews`)
      .then((data) => { if (!cancelled) setReviews(data); })
      .catch((err) => { if (!cancelled) { setReviews([]); setError(err.message); } });
    return () => { cancelled = true; };
  }, [profileId]);
  useEffect(() => load(), [load]);

  if (!profile) return <NoProfiles goProfiles={goProfiles} />;

  return (
    <>
      <h1>Feedback history</h1>
      <p className="lead">Every review is saved in MongoDB, newest first. Reload the page and it is all still here.</p>
      <section className="panel">
        <ProfilePicker profiles={profiles} profile={profile} onSelect={onSelect} />
        <div className="profile-line">
          <LevelTag level={profile.experienceLevel} />
          <span className="muted">{profile.role}</span>
        </div>
      </section>

      {error && (
        <p role="alert" className="error">Could not load reviews: {error} <button className="link" onClick={load}>Retry</button></p>
      )}
      {reviews === null && !error && <p className="muted">Loading reviews…</p>}
      {reviews !== null && reviews.length === 0 && !error && (
        <section className="panel empty">
          <h2>No reviews yet</h2>
          <p className="muted">Answer a question on the Practice page and the feedback will be saved here.</p>
        </section>
      )}
      {reviews !== null && reviews.length > 0 && (
        <>
          <p className="muted">{reviews.length} {reviews.length === 1 ? "review" : "reviews"}</p>
          {reviews.map((r) => <ReviewCard key={r._id} review={r} />)}
        </>
      )}
    </>
  );
}
