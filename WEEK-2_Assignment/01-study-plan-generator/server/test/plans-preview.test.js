// HTTP tests for the Week 2 preview/confirm flow. Like chat.test.js, they need
// a real MongoDB: set TEST_MONGO_URI (e.g. mongodb://127.0.0.1:27017). Each run
// uses a throwaway database and replaces Gemini with a mock, so no key is used.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const uri = process.env.TEST_MONGO_URI;
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString();

test("AI plan preview and confirmation", { skip: !uri }, async (t) => {
  process.env.JWT_SECRET = randomUUID() + randomUUID();
  process.env.GEMINI_API_KEY ||= "test";
  const { default: mongoose } = await import("mongoose");
  const { default: app } = await import("../app.js");
  const { llm } = await import("../services/llm.service.js");
  const { default: StudyPlan } = await import("../models/StudyPlan.js");
  const { default: StudyGoal } = await import("../models/StudyGoal.js");
  const { User, Session } = await import("../models/User.js");

  const dbName = "plans_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(uri, { dbName });
  await Promise.all([User.init(), Session.init(), StudyPlan.init()]);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  // Gemini mock: counts calls and records the last prompt.
  let calls = 0;
  let lastMessages;
  let reply = () => ({ text: "Day 1: Hooks basics (1 h), practice (0.5 h)\nDay 5: Revision and self-test" });
  t.mock.method(llm, "invoke", async (messages) => {
    calls += 1;
    lastMessages = messages;
    return reply();
  });

  // One cookie jar per simulated student, sending what the real client sends.
  function student() {
    let cookie = "";
    return async function request(path, body, method = body === undefined ? "GET" : "POST") {
      const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
        method,
        headers: { "Content-Type": "application/json", "X-StudyPilot": "1", Cookie: cookie },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
      });
      if (res.headers.has("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
      return { status: res.status, body: res.status === 204 ? null : await res.json() };
    };
  }

  const alice = student();
  assert.equal((await alice("/auth/signup", { email: "alice@example.test", password: "classroom-test" })).status, 201);
  const bob = student();
  assert.equal((await bob("/auth/signup", { email: "bob@example.test", password: "classroom-test" })).status, 201);

  async function createGoal(request, fields = {}) {
    const res = await request("/goals", {
      subject: "React",
      topics: ["Hooks", "Routing", "Redux"],
      deadline: inDays(4),
      hoursPerDay: 1.5,
      proficiency: "Beginner",
      ...fields,
    });
    assert.equal(res.status, 201);
    return res.body;
  }
  const planCount = () => StudyPlan.countDocuments();

  await t.test("preview: 4 days after today at 1.5 h/day gives 5 days and 7.5 hours, and saves nothing", async () => {
    const goal = await createGoal(alice);
    const before = await planCount();
    const callsBefore = calls;

    const first = await alice("/plans/preview", { goalId: goal._id });
    assert.equal(first.status, 200);
    assert.deepEqual(Object.keys(first.body).sort(),
      ["availableHours", "days", "generatedPlan", "goalId", "goalVersion", "previewId"]);
    assert.equal(first.body.goalId, goal._id);
    assert.equal(first.body.days, 5);
    assert.equal(first.body.availableHours, 7.5);
    assert.equal(first.body.goalVersion, goal.updatedAt);
    assert.match(first.body.generatedPlan, /^Day 1:/);

    // The prompt is built from the saved goal and the server-computed budget.
    const prompt = lastMessages.at(-1).content;
    assert.match(prompt, /"availableDays": 5/);
    assert.match(prompt, /"totalAvailableHours": 7.5/);
    assert.match(prompt, /"hoursPerDay": 1.5/);
    assert.match(prompt, /Hooks.*Routing.*Redux/s);
    assert.match(prompt, /"proficiency": "Beginner"/);
    assert.equal(lastMessages[0].role, "system");

    // Regenerate = another preview: a new draft, still nothing saved.
    const second = await alice("/plans/preview", { goalId: goal._id });
    assert.equal(second.status, 200);
    assert.notEqual(second.body.previewId, first.body.previewId);
    assert.equal(calls - callsBefore, 2);
    assert.equal(await planCount(), before);
  });

  await t.test("deadline today gives a one-day plan", async () => {
    const goal = await createGoal(alice, { deadline: inDays(0) });
    const res = await alice("/plans/preview", { goalId: goal._id });
    assert.equal(res.status, 200);
    assert.equal(res.body.days, 1);
    assert.equal(res.body.availableHours, 1.5);
  });

  await t.test("past deadlines and windows over 30 days return 400 without calling the model", async () => {
    const callsBefore = calls;
    const past = await createGoal(alice, { deadline: inDays(-1) });
    const tooLong = await createGoal(alice, { deadline: inDays(30) }); // 31 inclusive days
    const res1 = await alice("/plans/preview", { goalId: past._id });
    const res2 = await alice("/plans/preview", { goalId: tooLong._id });
    assert.equal(res1.status, 400);
    assert.match(res1.body.error, /already passed/);
    assert.equal(res2.status, 400);
    assert.match(res2.body.error, /up to 30 days/);
    assert.equal(calls, callsBefore);

    const longest = await createGoal(alice, { deadline: inDays(29) }); // exactly 30 days
    assert.equal((await alice("/plans/preview", { goalId: longest._id })).body.days, 30);
  });

  await t.test("invalid, unknown and other students' goal IDs return 400 / 404 without calling the model", async () => {
    const callsBefore = calls;
    const bobsGoal = await createGoal(bob);
    for (const goalId of [undefined, "", "not-an-id", 42]) {
      assert.equal((await alice("/plans/preview", { goalId })).status, 400);
    }
    assert.equal((await alice("/plans/preview", { goalId: "64b7f0c2a1b2c3d4e5f60718" })).status, 404);
    assert.equal((await alice("/plans/preview", { goalId: bobsGoal._id })).status, 404);
    assert.equal(calls, callsBefore);
  });

  await t.test("an empty or failed model answer returns 502 and saves no plan", async () => {
    const goal = await createGoal(alice);
    const before = await planCount();
    for (const failure of [() => ({ text: "   " }), () => ({}), () => { throw new Error("offline"); }]) {
      reply = failure;
      const res = await alice("/plans/preview", { goalId: goal._id });
      assert.equal(res.status, 502);
      assert.match(res.body.error, /AI planner/);
    }
    reply = () => ({ text: "Day 1: Hooks" });
    assert.equal(await planCount(), before);
  });

  await t.test("confirm saves exactly one AI plan for the goal and does not call the model", async () => {
    const goal = await createGoal(alice);
    const preview = await alice("/plans/preview", { goalId: goal._id });
    const before = await planCount();
    const callsBefore = calls;

    const edited = "  Day 1: Hooks, edited by the student\nDay 5: Revision  ";
    const res = await alice("/plans/confirm", {
      goalId: goal._id,
      goalVersion: preview.body.goalVersion,
      generatedPlan: edited,
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.goalId, goal._id);
    assert.equal(res.body.source, "ai");
    assert.equal(res.body.title, "AI Study Plan: React");
    assert.equal(res.body.generatedPlan, edited.trim());
    assert.deepEqual(res.body.tasks, []);
    assert.equal(calls, callsBefore);
    assert.equal(await planCount(), before + 1);
    const saved = await StudyPlan.findById(res.body._id).lean();
    assert.equal(String(saved.goalId), goal._id);
  });

  await t.test("a goal edited after the preview makes confirm return 409", async () => {
    const goal = await createGoal(alice);
    const preview = await alice("/plans/preview", { goalId: goal._id });
    const edit = await alice(`/goals/${goal._id}`, { hoursPerDay: 2 }, "PATCH");
    assert.equal(edit.status, 200);
    const before = await planCount();

    const stale = await alice("/plans/confirm", {
      goalId: goal._id,
      goalVersion: preview.body.goalVersion,
      generatedPlan: preview.body.generatedPlan,
      previewId: preview.body.previewId,
    });
    assert.equal(stale.status, 409);
    assert.match(stale.body.error, /new preview/);
    assert.equal(await planCount(), before);

    // A fresh preview of the edited goal can be confirmed.
    const fresh = await alice("/plans/preview", { goalId: goal._id });
    assert.equal(fresh.body.availableHours, 10);
    const ok = await alice("/plans/confirm", {
      goalId: goal._id,
      goalVersion: fresh.body.goalVersion,
      generatedPlan: fresh.body.generatedPlan,
    });
    assert.equal(ok.status, 201);
  });

  await t.test("confirm validates its input", async () => {
    const goal = await createGoal(alice);
    const valid = { goalId: goal._id, goalVersion: goal.updatedAt, generatedPlan: "Day 1: Hooks" };
    const before = await planCount();
    for (const body of [
      { ...valid, generatedPlan: "   " },
      { ...valid, generatedPlan: undefined },
      { ...valid, generatedPlan: "x".repeat(50_001) },
      { ...valid, goalVersion: undefined },
      { ...valid, goalVersion: "yesterday" },
      { ...valid, goalId: "bad" },
      { ...valid, previewId: "not-a-uuid" },
    ]) {
      assert.equal((await alice("/plans/confirm", body)).status, 400, JSON.stringify(body).slice(0, 80));
    }
    assert.equal((await alice("/plans/confirm", { ...valid, goalId: "64b7f0c2a1b2c3d4e5f60718" })).status, 404);
    assert.equal((await bob("/plans/confirm", valid)).status, 404);
    assert.equal(await planCount(), before);

    // Exactly 50,000 characters is allowed, even in a multi-byte script
    // (~150 KB of UTF-8, above the old 100 KB body limit).
    const longest = await alice("/plans/confirm", { ...valid, generatedPlan: "अ".repeat(50_000) });
    assert.equal(longest.status, 201);
    assert.equal(longest.body.generatedPlan.length, 50_000);
  });

  await t.test("confirm rechecks the deadline: a preview whose deadline has since passed returns 400", async () => {
    const goal = await createGoal(alice, { deadline: inDays(0) });
    const preview = await alice("/plans/preview", { goalId: goal._id });
    // Simulate the day changing: move the deadline into the past without
    // touching updatedAt (so the version still matches).
    await StudyGoal.updateOne({ _id: goal._id }, { deadline: new Date(inDays(-1)) }, { timestamps: false });
    const res = await alice("/plans/confirm", {
      goalId: goal._id,
      goalVersion: preview.body.goalVersion,
      generatedPlan: preview.body.generatedPlan,
    });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /already passed/);
  });

  await t.test("bonus: confirming the same preview twice saves one plan", async () => {
    const goal = await createGoal(alice);
    const preview = await alice("/plans/preview", { goalId: goal._id });
    const body = {
      goalId: goal._id,
      goalVersion: preview.body.goalVersion,
      generatedPlan: preview.body.generatedPlan,
      previewId: preview.body.previewId,
    };
    const before = await planCount();
    const first = await alice("/plans/confirm", body);
    const repeat = await alice("/plans/confirm", body);
    assert.equal(first.status, 201);
    assert.equal(repeat.status, 200);
    assert.equal(repeat.body._id, first.body._id);

    // Two simultaneous clicks on a new preview also produce one plan.
    const next = await alice("/plans/preview", { goalId: goal._id });
    const racing = await Promise.all([1, 2].map(() => alice("/plans/confirm", {
      ...body, generatedPlan: next.body.generatedPlan, previewId: next.body.previewId,
    })));
    assert.deepEqual(racing.map((r) => r.status).sort(), [200, 201]);
    assert.equal(racing[0].body._id, racing[1].body._id);
    assert.equal(await planCount(), before + 2);

    // The same previewId cannot be reused for a different goal.
    const other = await createGoal(alice);
    const reuse = await alice("/plans/confirm", {
      goalId: other._id, goalVersion: other.updatedAt, generatedPlan: "x", previewId: preview.body.previewId,
    });
    assert.equal(reuse.status, 409);
  });

  await t.test("the original one-step /generate route still works and maps model failures to 502", async () => {
    const goal = await createGoal(alice);
    const saved = await alice("/plans/generate", { goalId: goal._id });
    assert.equal(saved.status, 201);
    assert.equal(saved.body.source, "ai");
    reply = () => ({ text: "" });
    const before = await planCount();
    assert.equal((await alice("/plans/generate", { goalId: goal._id })).status, 502);
    assert.equal(await planCount(), before);
    reply = () => ({ text: "Day 1: Hooks" });
  });

  await t.test("malformed and oversized bodies return 400 / 413, not 500", async () => {
    assert.equal((await alice("/plans/confirm", "{not json")).status, 400);
    assert.equal((await alice("/plans/confirm", { generatedPlan: "x".repeat(300_000) })).status, 413);
  });
});
