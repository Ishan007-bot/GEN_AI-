import { llm } from "../services/llm.service.js";
import { STUDY_ASSISTANT_SYSTEM_PROMPT } from "../prompts/ChatSystemPrompt.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import Conversation from "../models/Conversation.js";
import { validId, validPrompt, reply } from "../services/memory.service.js";
import { randomUUID } from "node:crypto";
import { MAX_PLAN_CHARS, isObjectId, isUuid, planWindow } from "../utils/planning.js";

const planTitle = (goal) => `AI Study Plan: ${goal.subject}`.slice(0, 120);

// Shared first half of every AI plan request: validate the ID, load the
// signed-in student's goal, and check the planning window in JavaScript.
// Sends the 400/404 response itself and returns null when the request fails.
async function loadPlannableGoal(req, res, goalId) {
  if (!isObjectId(goalId)) {
    res.status(400).json({ error: "A valid goal ID is required" });
    return null;
  }

  const goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });
  if (!goal) {
    res.status(404).json({ error: "Study goal not found" });
    return null;
  }

  const window = planWindow(goal);
  if (window.error) {
    res.status(400).json({ error: window.error });
    return null;
  }
  return { goal, ...window };
}

// Calls the planner. Returns the plan text, or sends 502 and returns null.
async function draftPlan(res, goal, days, totalHours) {
  try {
    const text = await generateStudyPlan(goal, days, totalHours);
    if (text.length > MAX_PLAN_CHARS) throw new Error("AI plan exceeds the length limit");
    return text;
  } catch {
    res.status(502).json({ error: "The AI planner could not create a plan. Please try again." });
    return null;
  }
}

// POST /api/plans/preview — generate a draft plan WITHOUT saving anything.
export async function previewPlan(req, res) {
  const { goalId } = req.body ?? {};
  const loaded = await loadPlannableGoal(req, res, goalId);
  if (!loaded) return;
  const { goal, days, availableHours } = loaded;

  const generatedPlan = await draftPlan(res, goal, days, availableHours);
  if (generatedPlan === null) return;

  return res.json({
    goalId: goal.id,
    days,
    availableHours,
    // The goal's updatedAt identifies the goal version this draft was built from.
    goalVersion: goal.updatedAt.toISOString(),
    // Idempotency key for confirm (bonus): one preview can be saved only once.
    previewId: randomUUID(),
    generatedPlan,
  });
}

// POST /api/plans/confirm — save a student-approved draft. Gemini is NOT called:
// the text is whatever the student reviewed and possibly edited.
export async function confirmPlan(req, res) {
  const { goalId, goalVersion, generatedPlan, previewId } = req.body ?? {};

  if (!isObjectId(goalId)) {
    return res.status(400).json({ error: "A valid goal ID is required" });
  }
  if (typeof goalVersion !== "string" || Number.isNaN(Date.parse(goalVersion))) {
    return res.status(400).json({ error: "goalVersion from the preview is required" });
  }
  if (typeof generatedPlan !== "string" || generatedPlan.trim() === "") {
    return res.status(400).json({ error: "The approved plan text cannot be blank" });
  }
  const text = generatedPlan.trim();
  if (text.length > MAX_PLAN_CHARS) {
    return res.status(400).json({ error: `The plan text exceeds ${MAX_PLAN_CHARS.toLocaleString("en-US")} characters` });
  }
  if (previewId !== undefined && !isUuid(previewId)) {
    return res.status(400).json({ error: "previewId must be the ID returned by the preview" });
  }

  const goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });
  if (!goal) {
    return res.status(404).json({ error: "Study goal not found" });
  }

  // Bonus: a repeated confirm of the same preview returns the plan already saved.
  if (previewId) {
    const existing = await StudyPlan.findOne({ owner: req.owner, previewId });
    if (existing) {
      return existing.goalId.equals(goal._id)
        ? res.status(200).json(existing)
        : res.status(409).json({ error: "This preview was already saved for a different goal" });
    }
  }

  // Stale preview: the goal was edited after the draft was generated.
  if (goal.updatedAt.toISOString() !== new Date(goalVersion).toISOString()) {
    return res.status(409).json({
      error: "This goal was edited after the preview. Generate a new preview before saving.",
    });
  }

  // Revalidate: the deadline may have passed since the preview was made.
  const window = planWindow(goal);
  if (window.error) {
    return res.status(400).json({ error: window.error });
  }

  try {
    const plan = await StudyPlan.create({
      owner: req.owner,
      goalId: goal._id,
      title: planTitle(goal),
      generatedPlan: text,
      source: "ai",
      tasks: [],
      ...(previewId ? { previewId } : {}),
    });
    return res.status(201).json(plan);
  } catch (error) {
    // Two confirms of the same preview raced; return the one that won.
    if (error?.code === 11000 && previewId) {
      const existing = await StudyPlan.findOne({ owner: req.owner, previewId });
      if (existing) return res.status(200).json(existing);
    }
    throw error; // database error -> 500 from the error middleware
  }
}

// POST /api/plans/generate — the original one-step flow (generate and save at
// once), kept for compatibility. It now shares the validation above and maps
// model failures to 502 instead of 500.
export async function generatePlan(req, res) {
  const { goalId } = req.body ?? {};
  const loaded = await loadPlannableGoal(req, res, goalId);
  if (!loaded) return;
  const { goal, days, availableHours } = loaded;

  const generatedPlan = await draftPlan(res, goal, days, availableHours);
  if (generatedPlan === null) return;

  const studyPlan = await StudyPlan.create({
    owner: req.owner,
    goalId: goal._id,
    title: planTitle(goal),
    generatedPlan,
    source: "ai",
    tasks: [],
  });
  return res.status(201).json(studyPlan);
}

export async function chat(req, res) {
  const { prompt, conversationId } = req.body ?? {};
  if (!validId(conversationId) || !validPrompt(prompt)) {
    return res.status(400).json({ error: "Provide a chat ID and 1–4000 characters." });
  }

  const thread = await Conversation.findOne({ _id: conversationId, owner: req.owner });
  if (!thread) return res.status(404).json({ error: "Conversation not found" });
  // Keep even worst-case UTF-8 transcripts below MongoDB's document size limit.
  if (thread.messages.length >= 200) {
    return res.status(409).json({ error: "100 turns reached. Start a new chat." });
  }
  const plan = thread.planId
    ? await StudyPlan.findOne({ _id: thread.planId, owner: req.owner }).populate({ path: "goalId", match: { owner: req.owner } }).lean()
    : null;
  if (thread.planId && !plan) {
    return res.status(409).json({ error: "Plan deleted. Start a new chat." });
  }

  let response;
  try {
    const system = STUDY_ASSISTANT_SYSTEM_PROMPT + "\nToday's date (India): " +
      new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "long" });
    response = await reply(thread, prompt.trim(), plan, system, llm);
  } catch {
    return res.status(502).json({ error: "AI service failed. Try again." });
  }
  try {
    await thread.save();
  } catch (err) {
    if (err.name !== "VersionError" && err.name !== "DocumentNotFoundError") throw err;
    return res.status(409).json({ error: "Chat changed. Reload before retrying." });
  }
  res.json({ response, title: thread.title });
}
