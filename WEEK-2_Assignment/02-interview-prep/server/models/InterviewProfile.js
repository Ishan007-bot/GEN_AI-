import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const MAX_ROLE_CHARS = 100;
export const MAX_TOPICS = 15;
export const MAX_TOPIC_CHARS = 80;

const schema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_ROLE_CHARS },
    experienceLevel: { type: String, required: true, enum: EXPERIENCE_LEVELS },
    topics: {
      type: [{ type: String, trim: true, minlength: 1, maxlength: MAX_TOPIC_CHARS }],
      validate: {
        validator: (topics) => topics.length >= 1 && topics.length <= MAX_TOPICS,
        message: `topics must contain 1 to ${MAX_TOPICS} items`,
      },
    },
  },
  { timestamps: true },
);

export default mongoose.model("InterviewProfile", schema);
