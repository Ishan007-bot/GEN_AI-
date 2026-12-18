import mongoose from "mongoose";

export const SUBMISSION_STATUSES = ["pending", "reviewed"];
export const MAX_PROJECT_NAME_CHARS = 120;
export const MAX_SUMMARY_CHARS = 5000;
export const MAX_CODE_CHARS = 20000;

// A synthetic student submission. `status` is application state: it starts
// "pending" and becomes "reviewed" only when an instructor approves a review
// (controllers/reviews.js). Clients cannot set it.
const schema = new mongoose.Schema(
  {
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true, index: true },
    projectName: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_PROJECT_NAME_CHARS },
    summary: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_SUMMARY_CHARS },
    // Optional: a summary-only submission has no code, and the reviewer must say so.
    codeExcerpt: { type: String, default: "", trim: true, maxlength: MAX_CODE_CHARS },
    status: { type: String, enum: SUBMISSION_STATUSES, default: "pending" },
  },
  { timestamps: true },
);

export default mongoose.model("Submission", schema);
