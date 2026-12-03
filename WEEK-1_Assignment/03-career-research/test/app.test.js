import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";

const searchToolName = "tavily_search";
const retrievedUrl = "https://example.com/jobs/backend-developer";
const validProfile = {
  targetRole: "Backend Developer",
  currentSkills: ["JavaScript", "Node.js"],
  experienceLevel: "Fresher",
  location: "India",
};
const completeAnswer = [
  "Current market requirements: Recent postings emphasize backend API development.",
  "Existing strengths: JavaScript and Node.js are relevant starting strengths.",
  "Skill gaps and priorities: Strengthen databases, testing, and deployment.",
  "Four-week learning roadmap: Week 1 APIs; Week 2 databases; Week 3 testing; Week 4 deployment.",
  "Project recommendations: Build and deploy a documented REST API.",
  `Sources: ${retrievedUrl}`,
].join("\n");

async function withServer(app, run) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

async function postCareerAnalysis(baseUrl, body) {
  return fetch(`${baseUrl}/career/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function createMockAgent(resultOrFunction) {
  const requests = [];
  const agent = {
    invoke: async (request) => {
      requests.push(request);
      return typeof resultOrFunction === "function"
        ? resultOrFunction(request)
        : resultOrFunction;
    },
  };
  return { agent, requests };
}

function createAgentResult({
  answer = completeAnswer,
  toolResults = [{ url: retrievedUrl, title: "Backend role requirements" }],
  toolName = searchToolName,
} = {}) {
  return {
    messages: [
      {
        type: "ai",
        tool_calls: [{ name: toolName, args: { query: "Backend jobs in India" } }],
        content: "",
      },
      {
        type: "tool",
        name: toolName,
        content: JSON.stringify(toolResults),
      },
      { type: "ai", content: answer },
    ],
  };
}

test("valid request invokes the agent, verifies search sources, and returns final text only", async () => {
  const { agent, requests } = createMockAgent(createAgentResult());
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postCareerAnalysis(baseUrl, validProfile);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(body), ["response"]);
    assert.match(body.response, /Current market requirements:/);
    assert.ok(body.response.includes(retrievedUrl));
  });

  assert.equal(requests.length, 1);
  assert.match(requests[0].messages[0].content, /Backend Developer/);
  assert.match(requests[0].messages[0].content, /India/);
});

test("accepts reasonable heading variations and markdown Sources headings", async () => {
  const markdownAnswer = [
    "## Market Requirements",
    "Recent postings emphasize backend API development.",
    "## Existing Strengths",
    "JavaScript and Node.js.",
    "## Skill Gaps & Priorities",
    "Databases and testing.",
    "## 4-Week Roadmap",
    "Week 1 APIs; Week 2 databases; Week 3 testing; Week 4 deployment.",
    "## Project Recommendations",
    "Build a REST API.",
    "## Sources",
    `- ${retrievedUrl}`,
  ].join("\n");
  const { agent } = createMockAgent(createAgentResult({ answer: markdownAnswer }));
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postCareerAnalysis(baseUrl, validProfile);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.response, markdownAnswer);
    assert.equal(body.response.match(/sources/gi).length, 1);
  });
});

test("empty skills are accepted and represented as a beginner profile", async () => {
  const { agent, requests } = createMockAgent(createAgentResult());
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postCareerAnalysis(baseUrl, {
      ...validProfile,
      currentSkills: [],
    });
    assert.equal(response.status, 200);
  });

  assert.match(requests[0].messages[0].content, /"currentSkills": \[\]/);
});

test("rejects malformed profiles before invoking the agent", async () => {
  const { agent, requests } = createMockAgent(createAgentResult());
  const app = createApp({ agent, searchToolName });
  const invalidProfiles = [
    {},
    { ...validProfile, targetRole: " " },
    { ...validProfile, experienceLevel: null },
    { ...validProfile, location: 42 },
    { ...validProfile, currentSkills: "Node.js" },
    { ...validProfile, currentSkills: ["Node.js", 2] },
    { ...validProfile, currentSkills: [" "] },
    [],
  ];

  await withServer(app, async (baseUrl) => {
    for (const profile of invalidProfiles) {
      const response = await postCareerAnalysis(baseUrl, profile);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, "string");
    }
  });

  assert.equal(requests.length, 0);
});

test("malformed JSON receives a JSON 400 response", async () => {
  const { agent } = createMockAgent(createAgentResult());
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/career/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"targetRole":',
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test("agent must execute Tavily and return verified source URLs", async () => {
  const cases = [
    {
      name: "no search tool result",
      result: { messages: [{ type: "ai", content: completeAnswer }] },
      expected: /verified career research/i,
    },
    {
      name: "search result without URLs",
      result: createAgentResult({ toolResults: [{ title: "No URL" }] }),
      expected: /verifiable source URLs/i,
    },
    {
      name: "unverified final citation",
      result: createAgentResult({
        answer: completeAnswer.replace(retrievedUrl, "https://fabricated.example/jobs"),
      }),
      expected: /could not be verified/i,
    },
  ];

  for (const scenario of cases) {
    const { agent } = createMockAgent(scenario.result);
    const app = createApp({ agent, searchToolName });

    await withServer(app, async (baseUrl) => {
      const response = await postCareerAnalysis(baseUrl, validProfile);
      assert.equal(response.status, 502, scenario.name);
      assert.match((await response.json()).error, scenario.expected, scenario.name);
    });
  }
});

test("adds retrieved source links when the agent omits a Sources section", async () => {
  const answerWithoutSources = completeAnswer
    .replace(`Sources: ${retrievedUrl}`, "")
    .trim();
  const { agent } = createMockAgent(createAgentResult({ answer: answerWithoutSources }));
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postCareerAnalysis(baseUrl, validProfile);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.match(body.response, /Sources:/);
    assert.ok(body.response.includes(retrievedUrl));
  });
});

test("incomplete agent answers and upstream errors return 502", async () => {
  const incompleteResult = createAgentResult({
    answer: "Current market requirements: API development.",
  });
  const cases = [
    {
      name: "incomplete answer",
      agent: createMockAgent(incompleteResult).agent,
      expected: /incomplete career analysis/i,
    },
    {
      name: "upstream failure",
      agent: {
        invoke: async () => {
          throw new Error("provider details must not reach the client");
        },
      },
      expected: /complete career research/i,
    },
  ];

  for (const scenario of cases) {
    const app = createApp({
      agent: scenario.agent,
      searchToolName,
    });

    await withServer(app, async (baseUrl) => {
      const response = await postCareerAnalysis(baseUrl, validProfile);
      assert.equal(response.status, 502, scenario.name);
      assert.match((await response.json()).error, scenario.expected, scenario.name);
    });
  }
});

test("requires an agent and Tavily tool name", () => {
  assert.throws(() => createApp({ agent: {}, searchToolName }), /invoke function/);
  assert.throws(
    () => createApp({ agent: { invoke: async () => ({}) }, searchToolName: "" }),
    /Tavily search tool name/,
  );
});

test("bonus: weeksAvailable is validated before the agent and adapts the roadmap request", async () => {
  const sixWeekAnswer = completeAnswer.replace(
    "Four-week learning roadmap",
    "6-week learning roadmap",
  );
  const { agent, requests } = createMockAgent(createAgentResult({ answer: sixWeekAnswer }));
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    for (const weeksAvailable of [0, 13, 2.5, "6"]) {
      const invalid = await postCareerAnalysis(baseUrl, { ...validProfile, weeksAvailable });
      assert.equal(invalid.status, 400);
    }
    assert.equal(requests.length, 0);

    const response = await postCareerAnalysis(baseUrl, { ...validProfile, weeksAvailable: 6 });
    assert.equal(response.status, 200);
  });

  assert.match(requests[0].messages[0].content, /exactly 6 week\(s\)/);
  assert.match(requests[0].messages[0].content, /"weeksAvailable": 6/);
});

test("roadmap defaults to four weeks when weeksAvailable is omitted", async () => {
  const { agent, requests } = createMockAgent(createAgentResult());
  const app = createApp({ agent, searchToolName });
  await withServer(app, async (baseUrl) => {
    assert.equal((await postCareerAnalysis(baseUrl, validProfile)).status, 200);
  });
  assert.match(requests[0].messages[0].content, /exactly 4 week\(s\)/);
});
