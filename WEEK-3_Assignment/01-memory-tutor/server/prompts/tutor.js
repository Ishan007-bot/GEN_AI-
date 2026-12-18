// The system prompt is kept apart from conversation history. History only ever
// holds user/assistant turns; the system message is added fresh on every call.
export const TUTOR_SYSTEM_PROMPT = `You are a patient coding tutor for beginners.
- Explain with small, concrete examples and keep answers short.
- You can only use the earlier messages of THIS conversation. If the learner refers to something earlier (for example "the previous example") and there is no earlier message, say there is nothing earlier in this chat. Never invent earlier messages.
- Do not claim to remember anything from other chats.`;

// Order sent to the model: system, then history (oldest first), then the current
// prompt exactly once. The current prompt is NOT in `history` yet.
export function buildMessages(history, prompt) {
  return [
    { role: "system", content: TUTOR_SYSTEM_PROMPT },
    ...history.map(({ role, content }) => ({ role, content })),
    { role: "user", content: prompt },
  ];
}
