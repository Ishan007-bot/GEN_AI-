import { generateText } from "../services/llm.service.js";
import { conversationExists, getHistory, listConversations, saveTurn } from "../services/history.service.js";
import { buildMessages } from "../prompts/tutor.js";
import { isValidId, parseChatInput } from "../utils/validation.js";

// Database errors are NOT caught here: they reach the app's error handler and
// become a generic 500. Only the model call maps to 502.
export async function chat(req, res) {
  const parsed = parseChatInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { conversationId, prompt } = parsed;

  const history = await getHistory(conversationId);
  let response;
  try {
    response = await generateText("tutor", buildMessages(history, prompt), `conv=${conversationId} history=${history.length} msgs`);
  } catch {
    return res.status(502).json({ error: "The tutor could not answer. Please try again." });
  }
  await saveTurn(conversationId, prompt, response); // awaited before reporting success
  res.json({ conversationId, response });
}

export async function conversations(req, res) {
  res.json(await listConversations());
}

export async function messages(req, res) {
  const { id } = req.params;
  if (!isValidId(id)) return res.status(400).json({ error: "Invalid conversation id" });
  if (!(await conversationExists(id))) return res.status(404).json({ error: "Conversation not found" });
  res.json({ conversationId: id, messages: await getHistory(id) });
}
