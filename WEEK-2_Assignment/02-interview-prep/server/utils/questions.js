// The interviewer is asked for exactly N numbered questions in plain text. The
// model can miscount, so the server checks the numbering itself instead of
// trusting the prompt, and refuses to save a set that does not match.

// Matches "1. text", "2) text" and "**3.** text" at the start of a line.
const NUMBERED_LINE = /^\s*(?:\*\*)?(\d{1,2})[.)](?:\*\*)?\s+\S/;

// Returns the question numbers found, in order of appearance.
export function numberedQuestionNumbers(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line) => NUMBERED_LINE.exec(line))
    .filter(Boolean)
    .map((match) => Number(match[1]));
}

// True only when the numbers are exactly 1, 2, ..., expected (no gaps, no extras).
export function hasExactlyNumberedQuestions(text, expected) {
  const numbers = numberedQuestionNumbers(text);
  return numbers.length === expected && numbers.every((n, index) => n === index + 1);
}
