import mongoose from "mongoose";

// _id IS the client's conversation id (a string), so the upsert key and the
// public id are the same value. The title is the first prompt, cut to 100 chars,
// and is only ever written when the conversation is first created.
const conversationSchema = new mongoose.Schema(
  { _id: { type: String, required: true }, title: { type: String, required: true, maxlength: 100 } },
  { timestamps: true }
);

export default mongoose.model("Conversation", conversationSchema);
