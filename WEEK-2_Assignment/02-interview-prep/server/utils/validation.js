// Deterministic request validation. These checks run BEFORE any database read
// for the profile and before any model call, so bad input costs no tokens.
import {
  EXPERIENCE_LEVELS, MAX_ROLE_CHARS, MAX_TOPICS, MAX_TOPIC_CHARS,
} from "../models/InterviewProfile.js";
import { RUBRIC_TYPES, MAX_QUESTION_CHARS, MAX_ANSWER_CHARS } from "../models/AnswerReview.js";

export const MIN_QUESTIONS = 1;
export const MAX_QUESTIONS = 10;
export const DEFAULT_RUBRIC = "conceptual";

export const isObjectId = (value) => typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);

// Trims and requires a non-empty string of at most `max` characters.
function text(value, label, max) {
  if (typeof value !== "string") return { error: `${label} must be a string` };
  const trimmed = value.trim();
  if (!trimmed) return { error: `${label} is required` };
  if (trimmed.length > max) return { error: `${label} must be at most ${max.toLocaleString("en-US")} characters` };
  return { value: trimmed };
}

export function parseProfileInput(body) {
  const input = body ?? {};
  const role = text(input.role, "role", MAX_ROLE_CHARS);
  if (role.error) return role;
  if (!EXPERIENCE_LEVELS.includes(input.experienceLevel)) {
    return { error: `experienceLevel must be one of: ${EXPERIENCE_LEVELS.join(", ")}` };
  }
  if (!Array.isArray(input.topics) || input.topics.length < 1) {
    return { error: "topics must be a non-empty array" };
  }
  if (input.topics.length > MAX_TOPICS) return { error: `topics can contain at most ${MAX_TOPICS} items` };
  const topics = [];
  for (const item of input.topics) {
    const topic = text(item, "each topic", MAX_TOPIC_CHARS);
    if (topic.error) return topic;
    topics.push(topic.value);
  }
  return { value: { role: role.value, experienceLevel: input.experienceLevel, topics } };
}

// Only real integers count: 5 is valid; "5", 5.5, 0, 11, null and NaN are not.
export function parseQuestionCount(value) {
  if (!Number.isInteger(value) || value < MIN_QUESTIONS || value > MAX_QUESTIONS) {
    return { error: `questionCount must be an integer from ${MIN_QUESTIONS} to ${MAX_QUESTIONS}` };
  }
  return { value };
}

export function parseGenerateInput(body) {
  const input = body ?? {};
  if (!isObjectId(input.profileId)) return { error: "A valid profileId is required" };
  const count = parseQuestionCount(input.questionCount);
  if (count.error) return count;
  return { value: { profileId: input.profileId, questionCount: count.value } };
}

export function parseReviewInput(body) {
  const input = body ?? {};
  if (!isObjectId(input.profileId)) return { error: "A valid profileId is required" };
  const question = text(input.question, "question", MAX_QUESTION_CHARS);
  if (question.error) return question;
  const answer = text(input.answer, "answer", MAX_ANSWER_CHARS);
  if (answer.error) return answer;
  const rubricType = input.rubricType ?? DEFAULT_RUBRIC;
  if (!RUBRIC_TYPES.includes(rubricType)) {
    return { error: `rubricType must be one of: ${RUBRIC_TYPES.join(", ")}` };
  }
  return { value: { profileId: input.profileId, question: question.value, answer: answer.value, rubricType } };
}
