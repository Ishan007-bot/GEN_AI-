export const MAX_PROMPT = 8000;
const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

export function isValidId(id) {
  return typeof id === "string" && ID_RE.test(id);
}

// Returns { error } or { conversationId, prompt }.
export function parseChatInput(body) {
  const { conversationId, prompt } = body ?? {};
  if (!isValidId(conversationId)) return { error: "conversationId must be 1-100 letters, digits, hyphens or underscores" };
  if (typeof prompt !== "string" || !prompt.trim()) return { error: "prompt is required" };
  if (prompt.trim().length > MAX_PROMPT) return { error: `prompt must be at most ${MAX_PROMPT} characters` };
  return { conversationId, prompt: prompt.trim() };
}
