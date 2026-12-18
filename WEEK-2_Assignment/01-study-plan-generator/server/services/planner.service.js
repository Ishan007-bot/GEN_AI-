import { llm } from "./llm.service.js";

import {
  STUDY_PLANNER_SYSTEM_PROMPT,
  buildStudyPlannerPrompt,
} from "../prompts/GoalPrompt.js";

export async function generateStudyPlan(goal, days, totalHours) {

  // Step 1 — Build the dynamic user prompt
  const prompt = buildStudyPlannerPrompt(goal, days, totalHours);

  // Step 2 — Prepare messages
  const messages = [
    {
      role: "system",
      content: STUDY_PLANNER_SYSTEM_PROMPT,
    },
    {
      role: "user",
      content: prompt,
    },
  ];

  // Step 3 — Invoke the LLM. One log line per call is the evidence that the
  // model ran; it records timing and size only, never prompts or keys.
  const started = Date.now();
  let result;
  try {
    result = await llm.invoke(messages);
  } catch (error) {
    console.error(`[ai] planner model call failed after ${Date.now() - started} ms (${error?.name ?? "Error"})`);
    throw error;
  }

  // Step 4 — Extract AI response
  const generatedPlan = typeof result?.text === "string" ? result.text.trim() : "";
  console.info(`[ai] planner model call: ${days} day(s), ${Date.now() - started} ms, ${generatedPlan.length} chars`);

  // Step 5 — Validate AI response
  if (!generatedPlan) {
    throw new Error("AI returned an empty study plan");
  }

  // Step 6 — Return the generated plan
  return generatedPlan;
}
