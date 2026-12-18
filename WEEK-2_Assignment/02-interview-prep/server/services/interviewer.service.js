import { generateText } from "./llm.service.js";
import { getInterviewerSystemPrompt, buildInterviewerPrompt } from "../prompts/InterviewerPrompt.js";
import { numberedQuestionNumbers, hasExactlyNumberedQuestions } from "../utils/questions.js";

// Generates `questionCount` questions for a saved profile. Returns plain text.
// Throws if the model fails, returns nothing, or returns a set that is not
// numbered 1..questionCount; the controller turns every one of those into a 502
// and saves nothing.
export async function generateQuestions(profile, questionCount) {
  const messages = [
    { role: "system", content: getInterviewerSystemPrompt(profile.experienceLevel, questionCount) },
    { role: "user", content: buildInterviewerPrompt(profile, questionCount) },
  ];
  const text = await generateText("interviewer", messages, `${questionCount} question(s), ${profile.experienceLevel}`);
  if (!hasExactlyNumberedQuestions(text, questionCount)) {
    console.error(
      `[ai] interviewer returned ${numberedQuestionNumbers(text).length} numbered question(s), expected ${questionCount}`,
    );
    throw new Error("The interviewer did not return the requested number of questions");
  }
  return text;
}
