import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Needs a real MongoDB: TEST_MONGO_URI=mongodb://127.0.0.1:27017 (a throwaway db is created and dropped).
const uri = process.env.TEST_MONGO_URI;
process.env.GEMINI_API_KEY ||= "test-key";

test("Persistent conversation API", { skip: !uri && "set TEST_MONGO_URI" }, async (t) => {
  const { default: app } = await import("../app.js");
  const { llm } = await import("../services/llm.service.js");
  const { default: Conversation } = await import("../models/Conversation.js");
  const { default: Message } = await import("../models/Message.js");
  await mongoose.connect(`${uri}/ph_test_${Date.now()}`);
  await Message.init();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

  const post = (body) => fetch(`${base}/api/tutor/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const get = (p) => fetch(`${base}${p}`);
  const counts = async (id) => ({ conversations: await Conversation.countDocuments(id ? { _id: id } : {}), messages: await Message.countDocuments(id ? { conversationId: id } : {}) });
  // Replies "echo:<prompt>" and records every message list the model receives.
  const mock = (impl) => { const calls = []; const m = t.mock.method(llm, "invoke", async (msgs) => { calls.push(msgs); return impl ? impl(msgs) : { text: `echo:${msgs.at(-1).content}` }; }); return { calls, restore: () => m.mock.restore() }; };

  await t.test("fresh id, first turn: 1 conversation, 2 messages; long title cut to 100", async () => {
    const { calls, restore } = mock();
    const long = "L".repeat(150);
    const r = await post({ conversationId: "t-first", prompt: long });
    assert.deepEqual(await r.json(), { conversationId: "t-first", response: `echo:${long}` });
    assert.deepEqual(await counts("t-first"), { conversations: 1, messages: 2 });
    assert.equal((await Conversation.findById("t-first").lean()).title.length, 100);
    assert.equal(calls[0].length, 2, "no history on the first turn");
    restore();
  });

  await t.test("second turn: same metadata and title, 4 messages, history sent in order", async () => {
    const { calls, restore } = mock();
    await post({ conversationId: "t-two", prompt: "first question" });
    const before = await Conversation.findById("t-two").lean();
    await new Promise((r) => setTimeout(r, 20));
    await post({ conversationId: "t-two", prompt: "second question" });
    const after = await Conversation.findById("t-two").lean();
    assert.equal(after.title, "first question", "title kept");
    assert.deepEqual(after.createdAt, before.createdAt);
    assert.deepEqual((await counts("t-two")).messages, 4);
    assert.deepEqual(calls[1].map((m) => [m.role, m.content]), [["system", calls[1][0].content], ["user", "first question"], ["assistant", "echo:first question"], ["user", "second question"]]);
    restore();
  });

  await t.test("a different id never sees another conversation's messages", async () => {
    const { calls, restore } = mock();
    await post({ conversationId: "t-iso-a", prompt: "secret-a" });
    await post({ conversationId: "t-iso-b", prompt: "hello b" });
    assert.equal(JSON.stringify(calls[1]).includes("secret-a"), false);
    restore();
  });

  await t.test("a second app instance (restart stand-in) reads the stored history", async () => {
    const { calls, restore } = mock();
    await post({ conversationId: "t-restart", prompt: "remember kiwi" });
    const { default: app2 } = await import("../app.js?instance=2");
    const s2 = app2.listen(0);
    await fetch(`http://127.0.0.1:${s2.address().port}/api/tutor/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: "t-restart", prompt: "what fruit?" }) });
    s2.close();
    assert.match(JSON.stringify(calls.at(-1)), /remember kiwi/);
    restore();
  });

  await t.test("list: titles and newest activity first, only id/title/updatedAt", async () => {
    const { restore } = mock();
    await post({ conversationId: "t-list-old", prompt: "older chat" });
    await new Promise((r) => setTimeout(r, 20));
    await post({ conversationId: "t-list-new", prompt: "newer chat" });
    await new Promise((r) => setTimeout(r, 20));
    await post({ conversationId: "t-list-old", prompt: "touch old again" }); // metadata updatedAt is refreshed by the upsert
    restore();
    const list = await (await get("/api/conversations")).json();
    const ids = list.map((c) => c.id);
    assert.ok(ids.indexOf("t-list-old") < ids.indexOf("t-list-new"), "old chat was touched last, so it is first");
    const row = list.find((c) => c.id === "t-list-new");
    assert.deepEqual(Object.keys(row).sort(), ["id", "title", "updatedAt"]);
    assert.equal(row.title, "newer chat");
    const times = list.map((c) => Date.parse(c.updatedAt));
    assert.deepEqual(times, [...times].sort((a, b) => b - a), "sorted most recent first");
  });

  await t.test("read messages: ordered; unknown id 404; bad id 400; tie-break by _id", async () => {
    const { restore } = mock();
    await post({ conversationId: "t-read", prompt: "one" });
    restore();
    const r = await get("/api/conversations/t-read/messages");
    assert.deepEqual(await r.json(), { conversationId: "t-read", messages: [{ role: "user", content: "one" }, { role: "assistant", content: "echo:one" }] });
    assert.equal((await get("/api/conversations/nope-unknown/messages")).status, 404);
    assert.equal((await get("/api/conversations/bad%20id/messages")).status, 400);
    const same = new Date();
    await Conversation.create({ _id: "t-tie", title: "tie" });
    await Message.collection.insertMany([
      { _id: new mongoose.Types.ObjectId(), conversationId: "t-tie", role: "user", content: "A", createdAt: same },
      { _id: new mongoose.Types.ObjectId(), conversationId: "t-tie", role: "assistant", content: "B", createdAt: same },
    ]);
    assert.deepEqual((await (await get("/api/conversations/t-tie/messages")).json()).messages.map((m) => m.content), ["A", "B"]);
  });

  await t.test("400 for invalid input with no model call and no write", async () => {
    const { calls, restore } = mock();
    const before = await counts();
    for (const body of [{ prompt: "x" }, { conversationId: "ok", prompt: " " }, { conversationId: "bad id", prompt: "x" }]) assert.equal((await post(body)).status, 400);
    assert.equal(calls.length, 0);
    assert.deepEqual(await counts(), before);
    restore();
  });

  await t.test("provider failure / empty reply: 502 and no new turn is written", async () => {
    let mode = "throw";
    const { restore } = mock(() => { if (mode === "throw") throw new Error("down"); return { text: " " }; });
    for (const m of ["throw", "empty"]) { mode = m; assert.equal((await post({ conversationId: "t-502", prompt: "q" })).status, 502); }
    assert.deepEqual(await counts("t-502"), { conversations: 0, messages: 0 });
    restore();
  });

  await t.test("database failures: controlled 500, no false success, 502 stays distinct", async (sub) => {
    const { calls, restore } = mock();
    // reading history fails: 500 before any model call
    const find = sub.mock.method(Message, "find", () => { throw new Error("db down"); });
    assert.equal((await post({ conversationId: "t-db1", prompt: "q" })).status, 500);
    assert.equal(calls.length, 0);
    find.mock.restore();
    // metadata write fails after a good model reply: 500, nothing stored
    const up = sub.mock.method(Conversation, "updateOne", () => { throw new Error("db down"); });
    const r = await post({ conversationId: "t-db2", prompt: "q" });
    assert.equal(r.status, 500);
    assert.deepEqual(await r.json(), { error: "Server error" });
    assert.deepEqual(await counts("t-db2"), { conversations: 0, messages: 0 });
    up.mock.restore();
    // message write fails midway: 500, and the leftover conversation (no atomicity) is visible
    const ins = sub.mock.method(Message, "insertMany", () => { throw new Error("db down"); });
    assert.equal((await post({ conversationId: "t-db3", prompt: "q" })).status, 500);
    assert.deepEqual(await counts("t-db3"), { conversations: 1, messages: 0 });
    ins.mock.restore();
    restore();
  });

  await t.test("compound index exists; unknown route 404; malformed JSON 400; oversized 413", async () => {
    const idx = await Message.collection.indexes();
    assert.ok(idx.some((i) => JSON.stringify(i.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })));
    assert.equal((await get("/api/nope")).status, 404);
    assert.equal((await fetch(`${base}/api/tutor/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: "{oops" })).status, 400);
    assert.equal((await post({ conversationId: "big", prompt: "x".repeat(70000) })).status, 413);
  });
});
