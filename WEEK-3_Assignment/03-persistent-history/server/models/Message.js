import mongoose from "mongoose";

// conversationId is a plain string reference, NOT an enforced foreign key: MongoDB
// does not check that the conversation exists.
const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true }
);

// Serves "all messages of one conversation, oldest first"; _id breaks ties when
// two messages share a createdAt millisecond.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export default mongoose.model("Message", messageSchema);
