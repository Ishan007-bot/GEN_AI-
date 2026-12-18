import test from "node:test";
import assert from "node:assert/strict";
import { addMessage, makeChat, markLastFailed, mergeStored, removeChat, setMessages, titleFrom } from "../src/chatState.js";

const two = () => { const a = makeChat(), b = makeChat(); return { a, b, chats: { [a.id]: a, [b.id]: b } }; };

test("each new chat has its own UUID and an empty transcript", () => {
  const { a, b } = two();
  assert.notEqual(a.id, b.id);
  assert.match(a.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(a.messages, []);
});

test("a reply is appended to the originating chat only, without mutating state", () => {
  const { a, b, chats } = two();
  const next = addMessage(chats, a.id, { role: "user", content: "hi" });
  assert.equal(next[a.id].messages.length, 1);
  assert.equal(next[b.id].messages.length, 0);
  assert.equal(chats[a.id].messages.length, 0, "original untouched");
});

test("title is the first user message, truncated; later messages keep it", () => {
  const { a, chats } = two();
  let s = addMessage(chats, a.id, { role: "user", content: "x".repeat(60) });
  assert.equal(s[a.id].title, titleFrom("x".repeat(60)));
  assert.equal(s[a.id].title.length, 41);
  s = addMessage(s, a.id, { role: "user", content: "second" });
  assert.equal(s[a.id].title.startsWith("xxx"), true);
});

test("failed request marks the user message, adds no assistant message", () => {
  const { a, chats } = two();
  let s = addMessage(chats, a.id, { role: "user", content: "q" });
  s = markLastFailed(s, a.id);
  assert.equal(s[a.id].messages.length, 1);
  assert.equal(s[a.id].messages[0].failed, true);
});

test("remove deletes one chat; unknown ids are ignored", () => {
  const { a, b, chats } = two();
  const s = addMessage(chats, a.id, { role: "user", content: "q" });
  assert.deepEqual(Object.keys(removeChat(s, a.id)), [b.id]);
  assert.equal(addMessage(s, "nope", { role: "user", content: "z" }), s);
});

test("stored conversations merge in unloaded; existing local chats are kept; messages load later", () => {
  const { a, chats } = two();
  const stored = [{ id: "s-1", title: "Saved one", updatedAt: "2026-01-01" }, { id: a.id, title: "dup", updatedAt: "2026-01-01" }];
  const merged = mergeStored(chats, [a.id], stored);
  assert.deepEqual(merged.order, [a.id, "s-1"]);
  assert.equal(merged.chats["s-1"].loaded, false);
  assert.equal(merged.chats[a.id].title, "New chat", "local chat not overwritten");
  const opened = setMessages(merged.chats, "s-1", [{ role: "user", content: "hi" }]);
  assert.equal(opened["s-1"].loaded, true);
  assert.equal(opened["s-1"].messages.length, 1);
});
