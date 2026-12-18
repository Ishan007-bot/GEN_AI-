import test from "node:test";
import assert from "node:assert/strict";
import { addMessage, clearMessages, makeChat, markLastFailed, removeChat, titleFrom } from "../src/chatState.js";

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

test("clear empties one chat; remove deletes one chat; unknown ids are ignored", () => {
  const { a, b, chats } = two();
  const s = addMessage(addMessage(chats, a.id, { role: "user", content: "q" }), b.id, { role: "user", content: "r" });
  assert.equal(clearMessages(s, a.id)[a.id].messages.length, 0);
  assert.equal(clearMessages(s, a.id)[b.id].messages.length, 1);
  assert.deepEqual(Object.keys(removeChat(s, a.id)), [b.id]);
  assert.equal(addMessage(s, "nope", { role: "user", content: "z" }), s);
});
