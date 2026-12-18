// Sends one turn. The conversation id is passed in by the caller, never generated here.
export async function sendChat(conversationId, prompt) {
  const res = await fetch("/api/tutor/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data.response;
}

// Clears the server-side (RAM) history of one conversation.
export async function clearServerHistory(conversationId) {
  const res = await fetch(`/api/tutor/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Could not clear the server history (${res.status})`);
}
