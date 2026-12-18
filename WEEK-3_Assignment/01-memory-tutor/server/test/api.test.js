import test from "node:test";
import assert from "node:assert/strict";

process.env.GEMINI_API_KEY ||= "test-key";
const { default: app } = await import("../app.js");
const { llm } = await import("../services/llm.service.js");

const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const post = (body) => fetch(`${base}/api/tutor/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

// Replies "echo:<current prompt>" and records every message list the model gets.
function mockModel(t, impl) {
  const calls = [];
  t.mock.method(llm, "invoke", async (messages) => { calls.push(messages); return impl ? impl(messages) : { text: `echo:${messages.at(-1).content}` }; });
  return calls;
}

test("recalls within a chat and keeps chats isolated (A JavaScript, B Python)", async (t) => {
  const calls = mockModel(t);
  await post({ conversationId: "iso-a", prompt: "My preferred language is JavaScript." });
  await post({ conversationId: "iso-b", prompt: "My preferred language is Python." });
  await post({ conversationId: "iso-a", prompt: "Which language do I prefer?" });
  const a = calls[2].map((m) => m.content).join("|");
  assert.match(a, /JavaScript/);
  assert.doesNotMatch(a, /Python/);
  await post({ conversationId: "iso-b", prompt: "Which language do I prefer?" });
  const b = calls[3].map((m) => m.content).join("|");
  assert.match(b, /Python/);
  assert.doesNotMatch(b, /JavaScript/);
});

test("follow-up gets the previous assistant message; current prompt appears once; system first", async (t) => {
  const calls = mockModel(t, (m) => ({ text: `reply-${m.length}` }));
  await post({ conversationId: "fu", prompt: "Show a closure example." });
  await post({ conversationId: "fu", prompt: "Simplify the previous example." });
  const second = calls[1];
  assert.deepEqual(second.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(second[2].content, "reply-2");
  assert.equal(second.filter((m) => m.content === "Simplify the previous example.").length, 1);
});

test("200 shape and DELETE: clears only the chosen chat (204), id can be reused empty", async (t) => {
  const calls = mockModel(t);
  const r = await post({ conversationId: "del-a", prompt: "hello A" });
  assert.deepEqual(await r.json(), { conversationId: "del-a", response: "echo:hello A" });
  await post({ conversationId: "del-b", prompt: "hello B" });
  assert.equal((await fetch(`${base}/api/tutor/conversations/del-a`, { method: "DELETE" })).status, 204);
  await post({ conversationId: "del-a", prompt: "again A" });
  assert.equal(calls.at(-1).length, 2, "A restarts with system + current only");
  await post({ conversationId: "del-b", prompt: "again B" });
  assert.equal(calls.at(-1).length, 4, "B history untouched");
  assert.equal((await fetch(`${base}/api/tutor/conversations/bad%20id`, { method: "DELETE" })).status, 400);
  assert.equal((await fetch(`${base}/api/tutor/conversations/never-used`, { method: "DELETE" })).status, 204);
});

test("400 for missing id, empty prompt, bad id, malformed JSON; no model call", async (t) => {
  const calls = mockModel(t);
  for (const body of [{ prompt: "x" }, { conversationId: "ok", prompt: "  " }, { conversationId: "no spaces", prompt: "x" }, { conversationId: "ok" }]) {
    assert.equal((await post(body)).status, 400);
  }
  const bad = await fetch(`${base}/api/tutor/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: "{oops" });
  assert.equal(bad.status, 400);
  assert.equal(calls.length, 0);
});

test("model failure or empty reply: 502 and history unchanged", async (t) => {
  let mode = "ok";
  const calls = mockModel(t, () => { if (mode === "throw") throw new Error("provider down"); if (mode === "empty") return { text: "  " }; return { text: "fine" }; });
  await post({ conversationId: "fail", prompt: "first" });
  mode = "throw";
  assert.equal((await post({ conversationId: "fail", prompt: "second" })).status, 502);
  mode = "empty";
  assert.equal((await post({ conversationId: "fail", prompt: "third" })).status, 502);
  mode = "ok";
  await post({ conversationId: "fail", prompt: "fourth" });
  const last = calls.at(-1);
  assert.deepEqual(last.map((m) => m.content).slice(1), ["first", "fine", "fourth"]);
});

test("routes: unknown 404, oversized body 413", async () => {
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  assert.equal((await post({ conversationId: "big", prompt: "x".repeat(70000) })).status, 413);
});
