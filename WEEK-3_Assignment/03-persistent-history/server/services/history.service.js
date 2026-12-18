import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

const TITLE_MAX = 100;

// Reads ONE conversation's messages, oldest first (_id as tie-breaker), as plain
// { role, content } objects: exactly the shape the model needs, nothing else.
export async function getHistory(conversationId) {
  const docs = await Message.find({ conversationId })
    .sort({ createdAt: 1, _id: 1 })
    .select("role content")
    .lean();
  return docs.map(({ role, content }) => ({ role, content }));
}

// Saves one successful turn. NOT atomic: step 1 may succeed and step 2 fail,
// leaving a conversation with no (or a half-written) turn. We do not hide that.
export async function saveTurn(conversationId, prompt, response) {
  // 1) metadata: the title is set on insert only, so it never changes afterwards.
  await Conversation.updateOne(
    { _id: conversationId },
    { $setOnInsert: { title: prompt.slice(0, TITLE_MAX) } },
    { upsert: true }
  );
  // 2) both messages, in order.
  await Message.insertMany([
    { conversationId, role: "user", content: prompt },
    { conversationId, role: "assistant", content: response },
  ], { ordered: true });
}

export async function listConversations() {
  const docs = await Conversation.find().sort({ updatedAt: -1, _id: 1 }).select("title updatedAt").lean();
  return docs.map((d) => ({ id: d._id, title: d.title, updatedAt: d.updatedAt }));
}

export const conversationExists = async (id) => Boolean(await Conversation.exists({ _id: id }));
