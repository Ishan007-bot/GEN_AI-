import mongoose from "mongoose";

// One generated set of interview questions. It is only ever created after the
// model returned a valid, non-empty answer (see controllers/practice.js).
const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
    questionsText: { type: String, required: true, trim: true, minlength: 1 },
    questionCount: { type: Number, required: true, min: 1, max: 10 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export default mongoose.model("PracticeSet", schema);
