import { generateText } from "./llm.service.js";
import { getEvaluatorSystemPrompt, buildEvaluatorPrompt } from "../prompts/EvaluatorPrompt.js";

// Evaluates one answer. The model keeps no memory between calls: it is given
// the saved profile, the question and the answer explicitly every time.
export async function evaluateAnswer(profile, question, answer, rubricType) {
  const messages = [
    { role: "system", content: getEvaluatorSystemPrompt(rubricType) },
    { role: "user", content: buildEvaluatorPrompt(profile, question, answer) },
  ];
  return generateText("evaluator", messages, `${rubricType} rubric`);
}
