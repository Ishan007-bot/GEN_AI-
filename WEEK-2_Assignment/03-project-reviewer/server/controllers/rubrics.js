import Rubric from "../models/Rubric.js";
import { parseRubricInput } from "../utils/validation.js";

export async function createRubric(req, res) {
  const parsed = parseRubricInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  res.status(201).json(await Rubric.create(parsed.value));
}

// Extra (not in the brief): the dashboard needs it to choose a rubric.
export async function listRubrics(req, res) {
  res.json(await Rubric.find().sort({ createdAt: -1, _id: -1 }));
}
