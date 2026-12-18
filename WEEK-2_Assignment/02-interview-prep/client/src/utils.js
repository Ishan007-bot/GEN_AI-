// Display helpers. The server is the authority on what is valid; these only
// make saved text easier to read.

// Splits the interviewer's plain-text output into individual questions.
// A question starts at a line like "1." / "2)" / "**3.**"; following lines belong to it.
const NUMBERED_LINE = /^\s*(?:\*\*)?(\d{1,2})[.)](?:\*\*)?\s+(.*)$/;

export function parseQuestions(text) {
  const questions = [];
  for (const line of String(text).split(/\r?\n/)) {
    const match = NUMBERED_LINE.exec(line);
    if (match) questions.push({ number: Number(match[1]), text: match[2].trim() });
    else if (questions.length && line.trim()) questions[questions.length - 1].text += "\n" + line.trim();
  }
  return questions;
}

// Splits the evaluator's feedback into its four sections. Returns null when the
// text does not follow that shape, so the caller can show it unchanged.
const HEADINGS = ["Correctness", "Missing concepts", "Reasoning quality", "One concrete improvement"];
const HEADING_LINE = new RegExp(`^\\s*(?:\\*\\*)?(${HEADINGS.join("|")})(?:\\*\\*)?\\s*:\\s*(?:\\*\\*)?`, "i");

export function splitFeedback(text) {
  const sections = [];
  for (const line of String(text).split(/\r?\n/)) {
    const match = HEADING_LINE.exec(line);
    if (match) {
      const heading = HEADINGS.find((h) => h.toLowerCase() === match[1].toLowerCase());
      sections.push({ heading, body: line.slice(match[0].length) });
    } else if (sections.length) sections[sections.length - 1].body += "\n" + line;
    else if (line.trim()) return null; // text before the first heading: show it unchanged
  }
  if (!sections.length) return null;
  return sections.map((s) => ({ ...s, body: s.body.trim() }));
}

export const formatDate = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
