import mongoose from "mongoose";

export const REVIEW_STATUSES = ["draft", "approved"];
export const MAX_FINAL_FEEDBACK_CHARS = 20000;

// One review of one submission. The model's text and the instructor's text are
// kept in separate fields:
//   draftFeedback  what the model wrote. Immutable: nothing may change it later.
//   finalFeedback  what the instructor approved. Empty until approval.
// `status` moves draft -> approved exactly once, and only through the approve
// endpoint's atomic update.
const schema = new mongoose.Schema(
  {
    submissionId: { type: mongoose.Schema.Types.ObjectId, ref: "Submission", required: true, index: true },
    draftFeedback: { type: String, required: true, trim: true, minlength: 1, immutable: true },
    finalFeedback: { type: String, default: "", trim: true, maxlength: MAX_FINAL_FEEDBACK_CHARS },
    status: { type: String, enum: REVIEW_STATUSES, default: "draft" },
    approvedAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model("Review", schema);
