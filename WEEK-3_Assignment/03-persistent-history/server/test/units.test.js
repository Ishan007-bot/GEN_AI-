import test from "node:test";
import assert from "node:assert/strict";
import { parseChatInput } from "../utils/validation.js";
import { buildMessages } from "../prompts/tutor.js";

test("input validation: id and prompt rules", () => {
  assert.equal(parseChatInput({ conversationId: "chat-1_A", prompt: " hi " }).prompt, "hi");
  for (const body of [undefined, {}, { prompt: "x" }, { conversationId: "bad id", prompt: "x" }, { conversationId: "a".repeat(101), prompt: "x" },
    { conversationId: "ok", prompt: "   " }, { conversationId: "ok", prompt: "x".repeat(8001) }]) assert.ok(parseChatInput(body).error);
});

test("message order: system, history, current prompt exactly once", () => {
  const msgs = buildMessages([{ role: "user", content: "q" }, { role: "assistant", content: "a" }], "now");
  assert.deepEqual(msgs.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(msgs.filter((m) => m.content === "now").length, 1);
});
