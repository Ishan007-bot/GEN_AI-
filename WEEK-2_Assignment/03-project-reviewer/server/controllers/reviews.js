import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";
import { draftReview } from "../services/reviewer.service.js";
import { isObjectId, parseApprovalInput } from "../utils/validation.js";
import { loadSubmissionOr4xx } from "./submissions.js";

// POST /api/submissions/:id/reviews
// Order of work, which is what keeps bad requests free and failed model calls
// from leaving data behind:
//   1. valid id                   -> 400, no database read, no model call
//   2. submission, then rubric    -> 404, no model call
//   3. call the model             -> 502 on any failure, nothing saved
//   4. create a NEW draft review  -> a database error is a 500
// A new generation never touches an existing review, approved or not.
export async function generateReview(req, res) {
  const submission = await loadSubmissionOr4xx(res, req.params.id);
  if (!submission) return;
  const rubric = await Rubric.findById(submission.rubricId);
  if (!rubric) return res.status(404).json({ error: "Rubric not found" });

  let draftFeedback;
  try {
    draftFeedback = await draftReview(rubric, submission);
  } catch {
    return res.status(502).json({ error: "The AI reviewer could not create a draft. Please try again." });
  }

  // status is "draft" by default: nothing here can approve a review.
  res.status(201).json(await Review.create({ submissionId: submission._id, draftFeedback }));
}

// PATCH /api/reviews/:id/approve
// Approval is the only way a review becomes "approved", and only from "draft".
// The state check and the write are ONE atomic operation, so two simultaneous
// approvals cannot both succeed.
export async function approveReview(req, res) {
  if (!isObjectId(req.params.id)) return res.status(400).json({ error: "A valid review ID is required" });
  const parsed = parseApprovalInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, status: "draft" },
    { $set: { finalFeedback: parsed.value.finalFeedback, status: "approved", approvedAt: new Date() } },
    { new: true },
  );

  if (!review) {
    const existing = await Review.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Review not found" });
    // Already approved. Approval is two writes (review, then submission) and this
    // database has no multi-document transaction, so if the second write once
    // failed the submission could still be "pending". Repairing it here makes a
    // repeat approval heal that state while still being rejected.
    await Submission.updateOne({ _id: existing.submissionId, status: "pending" }, { $set: { status: "reviewed" } });
    return res.status(409).json({ error: "This review has already been approved" });
  }

  await Submission.updateOne({ _id: review.submissionId }, { $set: { status: "reviewed" } });
  res.json(review);
}
