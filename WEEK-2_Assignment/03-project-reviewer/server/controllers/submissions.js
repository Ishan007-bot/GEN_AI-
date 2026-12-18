import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";
import { isObjectId, parseSubmissionInput } from "../utils/validation.js";

const newestFirst = { createdAt: -1, _id: -1 };

// Shared by every route that takes a submission id: 400 for a malformed id, 404
// for an unknown one. Sends the response itself and returns null in those cases.
export async function loadSubmissionOr4xx(res, id) {
  if (!isObjectId(id)) {
    res.status(400).json({ error: "A valid submission ID is required" });
    return null;
  }
  const submission = await Submission.findById(id);
  if (!submission) {
    res.status(404).json({ error: "Submission not found" });
    return null;
  }
  return submission;
}

export async function createSubmission(req, res) {
  const parsed = parseSubmissionInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  if (!(await Rubric.exists({ _id: parsed.value.rubricId }))) {
    return res.status(404).json({ error: "Rubric not found" });
  }
  // `status` is never taken from the client: a new submission is always pending.
  res.status(201).json(await Submission.create(parsed.value));
}

// Each submission comes with its rubric's title and a summary of its reviews:
// the status of the most recent review, and how many drafts and approvals exist.
export async function listSubmissions(req, res) {
  const [submissions, groups] = await Promise.all([
    Submission.find().sort(newestFirst).populate("rubricId", "title").lean(),
    Review.aggregate([
      { $sort: newestFirst },
      {
        $group: {
          _id: "$submissionId",
          latestStatus: { $first: "$status" },
          drafts: { $sum: { $cond: [{ $eq: ["$status", "draft"] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const byId = new Map(groups.map((g) => [String(g._id), g]));
  res.json(
    submissions.map((s) => {
      const g = byId.get(String(s._id));
      return {
        ...s,
        rubricId: s.rubricId?._id ?? null,
        rubricTitle: s.rubricId?.title ?? null,
        reviewSummary: { latestStatus: g?.latestStatus ?? null, drafts: g?.drafts ?? 0, approved: g?.approved ?? 0 },
      };
    }),
  );
}

// Drafts and approved reviews together, newest first.
export async function listReviews(req, res) {
  const submission = await loadSubmissionOr4xx(res, req.params.id);
  if (!submission) return;
  res.json(await Review.find({ submissionId: submission._id }).sort(newestFirst));
}
