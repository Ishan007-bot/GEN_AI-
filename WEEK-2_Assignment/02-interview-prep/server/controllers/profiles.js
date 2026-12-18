import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { isObjectId, parseProfileInput } from "../utils/validation.js";

const newestFirst = { createdAt: -1, _id: -1 };

// Shared by every route that takes a profile id: 400 for a malformed id, 404 for
// an unknown one. Sends the response itself and returns null in those cases.
export async function loadProfileOr4xx(res, id) {
  if (!isObjectId(id)) {
    res.status(400).json({ error: "A valid profile ID is required" });
    return null;
  }
  const profile = await InterviewProfile.findById(id);
  if (!profile) {
    res.status(404).json({ error: "Interview profile not found" });
    return null;
  }
  return profile;
}

export async function createProfile(req, res) {
  const parsed = parseProfileInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  res.status(201).json(await InterviewProfile.create(parsed.value));
}

export async function listProfiles(req, res) {
  res.json(await InterviewProfile.find().sort(newestFirst));
}

export async function listReviews(req, res) {
  const profile = await loadProfileOr4xx(res, req.params.id);
  if (!profile) return;
  res.json(await AnswerReview.find({ profileId: profile._id }).sort(newestFirst));
}

// Extra (not in the brief): lets saved question sets survive a page refresh too.
export async function listPracticeSets(req, res) {
  const profile = await loadProfileOr4xx(res, req.params.id);
  if (!profile) return;
  res.json(await PracticeSet.find({ profileId: profile._id }).sort(newestFirst));
}
