import mongoose from "mongoose";

export const MAX_TITLE_CHARS = 120;
export const MAX_CRITERIA = 10;
export const MAX_CRITERION_NAME_CHARS = 80;
export const MAX_CRITERION_DESCRIPTION_CHARS = 500;
export const MAX_INSTRUCTIONS_CHARS = 5000;

const criterion = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_CRITERION_NAME_CHARS },
    description: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_CRITERION_DESCRIPTION_CHARS },
  },
  { _id: false },
);

// The instructor's rubric. It is trusted input: it goes into the reviewer's
// system prompt, while student submissions never do.
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_TITLE_CHARS },
    criteria: {
      type: [criterion],
      validate: {
        validator: (list) => list.length >= 1 && list.length <= MAX_CRITERIA,
        message: `criteria must contain 1 to ${MAX_CRITERIA} items`,
      },
    },
    assignmentInstructions: { type: String, required: true, trim: true, minlength: 1, maxlength: MAX_INSTRUCTIONS_CHARS },
  },
  { timestamps: true },
);

export default mongoose.model("Rubric", schema);
