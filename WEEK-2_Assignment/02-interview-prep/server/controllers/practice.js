import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { generateQuestions } from "../services/interviewer.service.js";
import { evaluateAnswer } from "../services/evaluator.service.js";
import { parseGenerateInput, parseReviewInput } from "../utils/validation.js";
import { loadProfileOr4xx } from "./profiles.js";

// Order of work in both handlers, which is what keeps bad requests free and
// failed model calls from leaving data behind:
//   1. validate the body            -> 400, no database read, no model call
//   2. load the saved profile       -> 400 / 404, no model call
//   3. call the model               -> 502 on any failure, nothing saved
//   4. save the successful result   -> a database error is a 500
// The model call is the only thing inside try/catch, so a database failure in
// step 4 is never mistaken for a provider failure.

export async function generatePractice(req, res) {
  const parsed = parseGenerateInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const profile = await loadProfileOr4xx(res, parsed.value.profileId);
  if (!profile) return;

  let questionsText;
  try {
    questionsText = await generateQuestions(profile, parsed.value.questionCount);
  } catch {
    return res.status(502).json({ error: "The AI interviewer could not create questions. Please try again." });
  }

  const set = await PracticeSet.create({
    profileId: profile._id,
    questionsText,
    questionCount: parsed.value.questionCount,
  });
  res.status(201).json(set);
}

export async function reviewAnswer(req, res) {
  const parsed = parseReviewInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const profile = await loadProfileOr4xx(res, parsed.value.profileId);
  if (!profile) return;
  const { question, answer, rubricType } = parsed.value;

  let feedback;
  try {
    feedback = await evaluateAnswer(profile, question, answer, rubricType);
  } catch {
    return res.status(502).json({ error: "The AI evaluator could not review the answer. Please try again." });
  }

  const review = await AnswerReview.create({ profileId: profile._id, question, answer, feedback, rubricType });
  res.status(201).json(review);
}
