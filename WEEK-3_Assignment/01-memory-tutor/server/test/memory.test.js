import test from "node:test";
import assert from "node:assert/strict";
import { appendTurn, clearHistory, getHistory } from "../services/memory.service.js";
import { parseChatInput } from "../utils/validation.js";
import { buildMessages } from "../prompts/tutor.js";

test("unseen id has empty history; turns are stored in order", () => {
  assert.deepEqual(getHistory("m-1"), []);
  appendTurn("m-1", "q1", "a1");
  appendTurn("m-1", "q2", "a2");
  assert.deepEqual(getHistory("m-1").map((m) => m.content), ["q1", "a1", "q2", "a2"]);
});

test("returned history is a copy; histories are isolated; clear affects one id", () => {
  appendTurn("m-a", "qa", "aa");
  appendTurn("m-b", "qb", "ab");
  getHistory("m-a")[0].content = "tampered";
  assert.equal(getHistory("m-a")[0].content, "qa");
  clearHistory("m-a");
  assert.deepEqual(getHistory("m-a"), []);
  assert.equal(getHistory("m-b").length, 2);
});

test("a fresh module instance (like a restart) starts empty", async () => {
  appendTurn("m-r", "q", "a");
  const fresh = await import("../services/memory.service.js?restart=1");
  assert.deepEqual(fresh.getHistory("m-r"), []);
});

test("input validation: id and prompt rules", () => {
  assert.ok(parseChatInput({ conversationId: "chat-1_A", prompt: " hi " }).prompt === "hi");
  for (const body of [undefined, {}, { prompt: "x" }, { conversationId: "", prompt: "x" }, { conversationId: "bad id", prompt: "x" },
    { conversationId: "a".repeat(101), prompt: "x" }, { conversationId: 5, prompt: "x" }, { conversationId: "ok", prompt: "   " },
    { conversationId: "ok", prompt: 7 }, { conversationId: "ok", prompt: "x".repeat(8001) }]) {
    assert.ok(parseChatInput(body).error, JSON.stringify(body)?.slice(0, 40));
  }
  assert.ok(parseChatInput({ conversationId: "a".repeat(100), prompt: "x".repeat(8000) }).prompt);
});

test("message order: system, history, current prompt exactly once", () => {
  const msgs = buildMessages([{ role: "user", content: "q" }, { role: "assistant", content: "a" }], "now");
  assert.deepEqual(msgs.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(msgs.filter((m) => m.content === "now").length, 1);
});
