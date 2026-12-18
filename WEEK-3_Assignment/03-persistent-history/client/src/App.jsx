import { useEffect, useState } from "react";
import { addMessage, makeChat, markLastFailed, mergeStored, removeChat, setMessages } from "./chatState.js";
import { getMessages, listConversations, sendChat } from "./api.js";

export default function App() {
  // Lazy initializers run once, so the first chat's id is stable across renders.
  const [{ chats, order, activeId }, setStore] = useState(() => {
    const first = makeChat();
    return { chats: { [first.id]: first }, order: [first.id], activeId: first.id };
  });
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [loadingSaved, setLoadingSaved] = useState(false);

  const active = chats[activeId];
  const patch = (fn) => setStore((s) => fn(s));

  // On load, ask MongoDB (through the API) which conversations exist. Their
  // messages are fetched only when a chat is opened.
  useEffect(() => {
    let live = true;
    listConversations()
      .then((list) => live && patch((s) => ({ ...s, ...mergeStored(s.chats, s.order, list) })))
      .catch((err) => live && setError(`Could not load saved chats: ${err.message}`));
    return () => { live = false; };
  }, []);

  function newChat() {
    if (pending) return;
    const chat = makeChat();
    patch((s) => ({ chats: { ...s.chats, [chat.id]: chat }, order: [chat.id, ...s.order], activeId: chat.id }));
    setInput(""); setError("");
  }

  async function select(id) {
    if (pending || id === activeId) return;
    patch((s) => ({ ...s, activeId: id }));
    setInput(""); setError("");
    const chat = chats[id];
    if (chat.stored && !chat.loaded) {
      setPending(true); setLoadingSaved(true);
      try {
        const messages = await getMessages(id);
        patch((s) => ({ ...s, chats: setMessages(s.chats, id, messages) }));
      } catch (err) { setError(`Could not load this chat: ${err.message}`); }
      finally { setPending(false); setLoadingSaved(false); }
    }
  }

  async function send(e) {
    e.preventDefault();
    const prompt = input.trim();
    if (!prompt) { setError("Type a question first."); return; }
    if (pending) return;
    const id = activeId; // captured BEFORE awaiting: the reply goes to this chat only
    setError(""); setInput(""); setPending(true);
    patch((s) => ({ ...s, chats: addMessage(s.chats, id, { role: "user", content: prompt }) }));
    try {
      const reply = await sendChat(id, prompt);
      patch((s) => ({ ...s, chats: addMessage(s.chats, id, { role: "assistant", content: reply }) }));
    } catch (err) {
      patch((s) => ({ ...s, chats: markLastFailed(s.chats, id) }));
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  // Local-only: the entry leaves the list, the server still holds its RAM history.
  function removeLocal() {
    if (pending) return;
    patch((s) => {
      const rest = removeChat(s.chats, activeId);
      const order = s.order.filter((x) => x !== activeId);
      if (order.length) return { chats: rest, order, activeId: order[0] };
      const fresh = makeChat();
      return { chats: { [fresh.id]: fresh }, order: [fresh.id], activeId: fresh.id };
    });
    setError("");
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Tutor chats</h1>
        <button className="primary" data-testid="new-chat" onClick={newChat} disabled={pending}>+ New chat</button>
        <ul>
          {order.map((id) => (
            <li key={id}>
              <button data-testid="chat-item" className={id === activeId ? "item active" : "item"} onClick={() => select(id)} disabled={pending}>
                {chats[id].title}
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">Saved chats are loaded from MongoDB, so they survive a refresh.</p>
      </aside>

      <main className="main">
        <header>
          <div>
            <strong>{active.title}</strong>
            <div className="cid">Conversation ID: <code data-testid="conv-id">{activeId}</code></div>
          </div>
          <div className="actions">
            <button data-testid="remove-chat" onClick={removeLocal} disabled={pending}>Remove from list</button>
          </div>
        </header>

        <div className="transcript" data-testid="transcript">
          {active.messages.length === 0 && <p className="empty">Blank chat. Ask the tutor something.</p>}
          {active.messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}${m.failed ? " failed" : ""}`}>
              <span className="who">{m.role === "user" ? "You" : "Tutor"}</span>
              <div className="text">{m.content}</div>
              {m.failed && <div className="note">Not sent: no answer was received.</div>}
            </div>
          ))}
          {pending && <div className="msg assistant pending">{loadingSaved ? "Loading saved messages…" : "Tutor is thinking…"}</div>}
        </div>

        {error && <div className="error" role="alert" data-testid="error">{error}</div>}
        <form onSubmit={send} className="composer">
          <textarea data-testid="prompt" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a coding question…" rows={2} disabled={pending} />
          <button className="primary" data-testid="send" type="submit" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
        </form>
      </main>
    </div>
  );
}
