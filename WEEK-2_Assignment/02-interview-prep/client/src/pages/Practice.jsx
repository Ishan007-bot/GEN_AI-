import React, { useEffect, useRef, useState } from "react";
import { api } from "../services/api.js";
import { parseQuestions, formatDate } from "../utils.js";
import { ProfilePicker, NoProfiles, LevelTag, ReviewCard } from "../components.jsx";

const MAX_QUESTION = 1000;
const MAX_ANSWER = 8000;

export default function Practice({ profiles, profile, onSelect, goProfiles }) {
  const [count, setCount] = useState(5);
  const [sets, setSets] = useState(null); // saved question sets for this profile
  const [setsError, setSetsError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [lastReview, setLastReview] = useState(null);
  const formRef = useRef(null);
  const profileId = profile?._id;

  // Load the saved question sets whenever the profile changes (so they survive a refresh).
  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    setSets(null); setSetsError(""); setGenError(""); setReviewError("");
    setQuestion(""); setAnswer(""); setLastReview(null);
    api(`/profiles/${profileId}/practice-sets`)
      .then((data) => { if (!cancelled) setSets(data); })
      .catch((err) => { if (!cancelled) { setSets([]); setSetsError(err.message); } });
    return () => { cancelled = true; };
  }, [profileId]);

  if (!profile) return <NoProfiles goProfiles={goProfiles} />;

  const countValid = Number.isInteger(count) && count >= 1 && count <= 10;

  async function generate() {
    setGenerating(true); setGenError("");
    const requestedFor = profileId;
    try {
      const set = await api("/practice/generate", "POST", { profileId, questionCount: count });
      if (requestedFor === profileId) setSets((current) => [set, ...(current ?? [])]);
    } catch (err) {
      setGenError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function review(event) {
    event.preventDefault();
    setReviewing(true); setReviewError("");
    try {
      const saved = await api("/practice/review", "POST", { profileId, question, answer, rubricType: rubric });
      setLastReview(saved);
      setAnswer("");
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setReviewing(false);
    }
  }

  function practise(text) {
    setQuestion(text);
    setLastReview(null);
    setReviewError("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const latest = sets?.[0];
  const older = sets?.slice(1) ?? [];
  const canReview = question.trim() && answer.trim() && question.length <= MAX_QUESTION && answer.length <= MAX_ANSWER && !reviewing;

  return (
    <>
      <h1>Practice</h1>
      <section className="panel">
        <ProfilePicker profiles={profiles} profile={profile} onSelect={onSelect} disabled={generating || reviewing} />
        <div className="profile-line">
          <LevelTag level={profile.experienceLevel} />
          <span className="muted">{profile.role}</span>
          <div className="chips">{profile.topics.map((t, i) => <span className="chip" key={i}>{t}</span>)}</div>
        </div>
        <div className="inline-form">
          <label className="field narrow">
            <span>Questions (1–10)</span>
            <input type="number" min="1" max="10" step="1" value={Number.isNaN(count) ? "" : count}
              onChange={(e) => setCount(e.target.value === "" ? NaN : Number(e.target.value))} />
          </label>
          <button onClick={generate} disabled={generating || !countValid}>
            {generating ? "Generating questions…" : "Generate questions"}
          </button>
        </div>
        {!countValid && <p className="hint-error">Enter a whole number from 1 to 10.</p>}
        {generating && <p className="muted">The interviewer is writing {count} {profile.experienceLevel} questions. This can take 10–20 seconds.</p>}
        {genError && <p role="alert" className="error">{genError}</p>}
      </section>

      {setsError && <p role="alert" className="error">Could not load saved question sets: {setsError}</p>}
      {sets === null && !setsError && <p className="muted">Loading saved questions…</p>}
      {sets !== null && sets.length === 0 && !generating && (
        <p className="muted">No question sets yet for this profile. Generate one above.</p>
      )}

      {latest && (
        <section className="panel">
          <div className="panel-head">
            <h2>Question set</h2>
            <small className="muted">{latest.questionCount} questions · saved {formatDate(latest.createdAt)}</small>
          </div>
          <QuestionList set={latest} onPractise={practise} />
          {older.length > 0 && (
            <details className="older">
              <summary>Earlier question sets ({older.length})</summary>
              {older.map((s) => (
                <div key={s._id} className="older-set">
                  <small className="muted">{s.questionCount} questions · {formatDate(s.createdAt)}</small>
                  <QuestionList set={s} onPractise={practise} />
                </div>
              ))}
            </details>
          )}
        </section>
      )}

      <section className="panel" ref={formRef}>
        <h2>Answer a question</h2>
        <p className="muted">Pick a question above, or type your own. The evaluator sees this profile, the question and your answer, and nothing else.</p>
        <form onSubmit={review}>
          <label className="field">
            <span>Question <Counter value={question} max={MAX_QUESTION} /></span>
            <textarea rows={2} value={question} placeholder="e.g. Explain closures" onChange={(e) => setQuestion(e.target.value)} />
          </label>
          <label className="field">
            <span>Your answer <Counter value={answer} max={MAX_ANSWER} /></span>
            <textarea rows={8} value={answer} placeholder="Type your answer…" onChange={(e) => setAnswer(e.target.value)} />
          </label>
          <fieldset className="rubric">
            <legend>Rubric</legend>
            <label><input type="radio" name="rubric" checked={rubric === "conceptual"} onChange={() => setRubric("conceptual")} />
              <span><b>Conceptual</b> accuracy, depth, examples</span></label>
            <label><input type="radio" name="rubric" checked={rubric === "coding"} onChange={() => setRubric("coding")} />
              <span><b>Coding</b> correctness, edge cases, complexity, code quality</span></label>
          </fieldset>
          {reviewError && <p role="alert" className="error">{reviewError}</p>}
          <div className="actions">
            <button disabled={!canReview}>{reviewing ? "Evaluating your answer…" : "Submit for review"}</button>
            {reviewing && <small className="muted">This can take 10–20 seconds.</small>}
          </div>
        </form>
      </section>

      {lastReview && (
        <section>
          <h2 className="section-title">Saved feedback</h2>
          <ReviewCard review={lastReview} highlight />
        </section>
      )}
    </>
  );
}

function Counter({ value, max }) {
  return <em className={value.length > max ? "counter over" : "counter"}>{value.length.toLocaleString("en-US")} / {max.toLocaleString("en-US")}</em>;
}

function QuestionList({ set, onPractise }) {
  const questions = parseQuestions(set.questionsText);
  if (!questions.length) return <p className="plain">{set.questionsText}</p>;
  return (
    <ol className="questions">
      {questions.map((q) => (
        <li key={q.number}>
          <span className="num">{q.number}</span>
          <p className="plain">{q.text}</p>
          <button className="secondary small" onClick={() => onPractise(q.text)}>Answer this</button>
        </li>
      ))}
    </ol>
  );
}
