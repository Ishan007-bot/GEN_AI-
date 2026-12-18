import { generateText } from "./llm.service.js";
import { getReviewerSystemPrompt, buildReviewerPrompt } from "../prompts/ReviewerPrompt.js";
import { findDraftProblems } from "../utils/draftChecks.js";

// Drafts feedback for a saved submission against its saved rubric. Returns plain
// text. Throws if the model fails, returns nothing, or returns a draft that
// breaks a rule the code enforces (see utils/draftChecks.js); the controller
// turns every one of those into a 502 and saves nothing.
export async function draftReview(rubric, submission) {
  const messages = [
    { role: "system", content: getReviewerSystemPrompt(rubric) },
    { role: "user", content: buildReviewerPrompt(submission) },
  ];
  const text = await generateText("reviewer", messages, `${rubric.criteria.length} criteria`);
  const hasCode = (submission.codeExcerpt ?? "").trim().length > 0;
  const problems = findDraftProblems(text, rubric.criteria, { hasCode });
  if (problems.length) {
    console.error(`[ai] reviewer draft rejected: ${problems.join("; ")}`);
    throw new Error("The reviewer draft broke a rule: " + problems.join("; "));
  }
  return text;
}
