const json = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};

// Sends one turn. The conversation id is passed in by the caller, never generated here.
export async function sendChat(conversationId, prompt) {
  const data = await json(await fetch("/api/tutor/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  }));
  return data.response;
}

export const listConversations = async () => json(await fetch("/api/conversations"));
export const getMessages = async (id) => (await json(await fetch(`/api/conversations/${encodeURIComponent(id)}/messages`))).messages;
