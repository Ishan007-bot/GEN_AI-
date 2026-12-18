// Pure helpers for the chat collection. `chats` is an object keyed by conversation
// id: { [id]: { id, title, messages: [{ role, content, failed? }] } }. Every helper
// returns a NEW object, so React state is never mutated.
export const DEFAULT_TITLE = "New chat";

export function makeChat() {
  return { id: crypto.randomUUID(), title: DEFAULT_TITLE, messages: [] };
}

export const titleFrom = (text) => {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
};

// Adds a message to ONE chat (the id captured when the request started). The
// first user message becomes the title; no LLM is used for titles.
export function addMessage(chats, id, message) {
  const chat = chats[id];
  if (!chat) return chats;
  const title = chat.title === DEFAULT_TITLE && message.role === "user" ? titleFrom(message.content) : chat.title;
  return { ...chats, [id]: { ...chat, title, messages: [...chat.messages, message] } };
}

// Marks the newest user message of one chat as "not sent" after a failed request.
export function markLastFailed(chats, id) {
  const chat = chats[id];
  if (!chat) return chats;
  const messages = chat.messages.slice();
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") { messages[i] = { ...messages[i], failed: true }; break; }
  }
  return { ...chats, [id]: { ...chat, messages } };
}

export const clearMessages = (chats, id) => (chats[id] ? { ...chats, [id]: { ...chats[id], title: DEFAULT_TITLE, messages: [] } } : chats);

export function removeChat(chats, id) {
  const { [id]: _removed, ...rest } = chats;
  return rest;
}
