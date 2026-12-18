import mongoose from "mongoose";

export const RUBRIC_TYPES = ["conceptual", "coding"];
export const MAX_QUESTION_CHARS = 1000;
export const MAX_ANSWER_CHARS = 8000;

// A saved review is an application record: the question, the candidate's
// answer and the feedback, tied to a profile. The model never "remembers" it;
// every evaluation call is given the profile and question explicitly.
const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
    question: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_QUESTION_CHARS },
    answer: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_ANSWER_CHARS },
    feedback: { type: String, required: true, trim: true, minlength: 1 },
    rubricType: { type: String, enum: RUBRIC_TYPES, default: "conceptual" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export default mongoose.model("AnswerReview", schema);
