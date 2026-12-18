// Code-side checks on the model's draft. The prompt tells the model what to do,
// but a prompt is not a guarantee, so a few things that must never be saved are
// checked here too. A draft that fails any check is rejected (502) and nothing
// is stored.
//
// These are deliberately simple, best-effort checks, not a proof. They catch the
// obvious failures: a criterion left out, a numeric grade, or a first-person
// claim of having run or opened something. They cannot judge whether the
// observations themselves are accurate.

// "8/10", "45/50", "100/100" and "Grade: A", "Score = 7", "Marks: 80".
const GRADE_PATTERNS = [
  /\b\d{1,3}\s*\/\s*(?:5|10|20|25|50|100)\b/,
  /\b(?:grade|score|marks?)\s*[:=]/i,
];

// "I ran the tests", "we executed the code", "I cloned the repo". Negations such
// as "I have not run" do not match because the verb must follow "I" directly.
const EXECUTION_CLAIM = /\b(?:I|we)\s+(?:have\s+|had\s+)?(?:ran|executed|cloned|opened|inspected|tested|checked out|visited)\b/i;

// Returns a list of problems; an empty list means the draft passed.
// `hasCode` is false for a summary-only submission. Without code there is little
// the reviewer can verify, so the draft must say "Insufficient evidence" somewhere
// instead of presenting the student's claims as findings.
export function findDraftProblems(text, criteria, { hasCode = true } = {}) {
  const problems = [];
  const lower = String(text).toLowerCase();
  for (const { name } of criteria) {
    if (!lower.includes(name.toLowerCase())) problems.push(`does not cover the criterion "${name}"`);
  }
  if (!hasCode && !/insufficient evidence/i.test(text)) problems.push('does not identify the insufficient evidence in a summary-only submission');
  if (GRADE_PATTERNS.some((pattern) => pattern.test(text))) problems.push("contains a numeric grade or score");
  if (EXECUTION_CLAIM.test(text)) problems.push("claims to have run, tested or opened something");
  return problems;
}
