// Deterministic request validation. These checks run before any database write
// and before any model call.
import {
  MAX_TITLE_CHARS, MAX_CRITERIA, MAX_CRITERION_NAME_CHARS, MAX_CRITERION_DESCRIPTION_CHARS, MAX_INSTRUCTIONS_CHARS,
} from "../models/Rubric.js";
import { MAX_PROJECT_NAME_CHARS, MAX_SUMMARY_CHARS, MAX_CODE_CHARS } from "../models/Submission.js";
import { MAX_FINAL_FEEDBACK_CHARS } from "../models/Review.js";

export const isObjectId = (value) => typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);

// Trims and requires a non-empty string of at most `max` characters.
function text(value, label, max) {
  if (typeof value !== "string") return { error: `${label} must be a string` };
  const trimmed = value.trim();
  if (!trimmed) return { error: `${label} is required` };
  if (trimmed.length > max) return { error: `${label} must be at most ${max.toLocaleString("en-US")} characters` };
  return { value: trimmed };
}

export function parseRubricInput(body) {
  const input = body ?? {};
  const title = text(input.title, "title", MAX_TITLE_CHARS);
  if (title.error) return title;
  const instructions = text(input.assignmentInstructions, "assignmentInstructions", MAX_INSTRUCTIONS_CHARS);
  if (instructions.error) return instructions;
  if (!Array.isArray(input.criteria) || input.criteria.length < 1) return { error: "criteria must be a non-empty array" };
  if (input.criteria.length > MAX_CRITERIA) return { error: `criteria can contain at most ${MAX_CRITERIA} items` };

  const criteria = [];
  const seen = new Set();
  for (const [index, item] of input.criteria.entries()) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return { error: `criteria[${index}] must be an object` };
    const name = text(item.name, `criteria[${index}].name`, MAX_CRITERION_NAME_CHARS);
    if (name.error) return name;
    if (/[\r\n]/.test(name.value)) return { error: `criteria[${index}].name must be a single line` };
    const description = text(item.description, `criteria[${index}].description`, MAX_CRITERION_DESCRIPTION_CHARS);
    if (description.error) return description;
    // The reviewer headings are matched by name, so names must be unique.
    const key = name.value.toLowerCase();
    if (seen.has(key)) return { error: `criterion names must be unique ("${name.value}" is repeated)` };
    seen.add(key);
    criteria.push({ name: name.value, description: description.value });
  }
  return { value: { title: title.value, assignmentInstructions: instructions.value, criteria } };
}

export function parseSubmissionInput(body) {
  const input = body ?? {};
  if (!isObjectId(input.rubricId)) return { error: "A valid rubricId is required" };
  const projectName = text(input.projectName, "projectName", MAX_PROJECT_NAME_CHARS);
  if (projectName.error) return projectName;
  const summary = text(input.summary, "summary", MAX_SUMMARY_CHARS);
  if (summary.error) return summary;
  // codeExcerpt is optional. Missing, null or blank all mean "no code supplied".
  let codeExcerpt = "";
  if (input.codeExcerpt !== undefined && input.codeExcerpt !== null) {
    if (typeof input.codeExcerpt !== "string") return { error: "codeExcerpt must be a string" };
    codeExcerpt = input.codeExcerpt.trim();
    if (codeExcerpt.length > MAX_CODE_CHARS) {
      return { error: `codeExcerpt must be at most ${MAX_CODE_CHARS.toLocaleString("en-US")} characters` };
    }
  }
  return { value: { rubricId: input.rubricId, projectName: projectName.value, summary: summary.value, codeExcerpt } };
}

export function parseApprovalInput(body) {
  const feedback = text((body ?? {}).finalFeedback, "finalFeedback", MAX_FINAL_FEEDBACK_CHARS);
  return feedback.error ? feedback : { value: { finalFeedback: feedback.value } };
}
