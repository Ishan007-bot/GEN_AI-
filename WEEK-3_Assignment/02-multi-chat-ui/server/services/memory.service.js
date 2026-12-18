// Application-managed conversation memory: a Map keyed by conversation ID.
// It lives in RAM, so it is empty after every restart and grows without limit.
const conversations = new Map();

// Returns a copy, so callers can never mutate stored history by accident.
export function getHistory(id) {
  return conversations.has(id) ? conversations.get(id).map((m) => ({ ...m })) : [];
}

// Stores one finished turn: the user message, then the assistant reply.
export function appendTurn(id, userContent, assistantContent) {
  const history = conversations.get(id) ?? [];
  history.push({ role: "user", content: userContent }, { role: "assistant", content: assistantContent });
  conversations.set(id, history);
}

export function clearHistory(id) {
  return conversations.delete(id);
}

export function conversationCount() {
  return conversations.size;
}
