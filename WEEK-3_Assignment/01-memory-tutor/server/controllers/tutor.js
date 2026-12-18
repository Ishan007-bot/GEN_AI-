import { generateText } from "../services/llm.service.js";
import { appendTurn, clearHistory, getHistory } from "../services/memory.service.js";
import { buildMessages } from "../prompts/tutor.js";
import { isValidId, parseChatInput } from "../utils/validation.js";

export async function chat(req, res) {
  const parsed = parseChatInput(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { conversationId, prompt } = parsed;

  const history = getHistory(conversationId);
  let response;
  try {
    response = await generateText("tutor", buildMessages(history, prompt), `conv=${conversationId} history=${history.length} msgs`);
  } catch {
    // Nothing is stored: a failed turn leaves the history exactly as it was.
    return res.status(502).json({ error: "The tutor could not answer. Please try again." });
  }
  appendTurn(conversationId, prompt, response);
  res.json({ conversationId, response });
}

export function clearConversation(req, res) {
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Invalid conversation id" });
  clearHistory(req.params.id);
  res.status(204).end();
}
