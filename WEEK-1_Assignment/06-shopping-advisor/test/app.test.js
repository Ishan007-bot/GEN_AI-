import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";

const searchToolName = "tavily_search";
const retrievedUrl = "https://example.com/reviews/asus-vivobook";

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

async function postShoppingQuestion(baseUrl, body) {
  return fetch(`${baseUrl}/shopping/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function createAgent(messagesOrError) {
  const requests = [];
  const agent = {
    invoke: async (request) => {
      requests.push(request);
      if (messagesOrError instanceof Error) {
        throw messagesOrError;
      }
      return { messages: messagesOrError };
    },
  };
  return { agent, requests };
}

test("internal catalogue request returns the final answer without web-search requirements", async () => {
  const { agent, requests } = createAgent([
    {
      type: "tool",
      name: "search_product",
      content: '{"name":"MacBook Air","price":90000}',
    },
    { type: "ai", content: "The MacBook Air costs INR 90,000 in our store." },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "What is the price of the MacBook Air?",
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      response: "The MacBook Air costs INR 90,000 in our store.",
    });
  });

  assert.match(requests[0].messages[0].content, /MacBook Air/);
});

test("catalogue-only comparisons do not require a web search", async () => {
  const { agent } = createAgent([
    {
      type: "tool",
      name: "search_product",
      content: '{"found":true,"product":{"name":"Lenovo IdeaPad","price":45000}}',
    },
    {
      type: "tool",
      name: "search_product",
      content: '{"found":true,"product":{"name":"ASUS Vivobook","price":55000}}',
    },
    {
      type: "ai",
      content: "The ASUS Vivobook has 16GB RAM; the Lenovo IdeaPad is cheaper.",
    },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Compare the Lenovo IdeaPad and ASUS Vivobook for programming.",
    });
    assert.equal(response.status, 200);
  });
});

test("external citations must come from Tavily results", async () => {
  const { agent } = createAgent([
    {
      type: "tool",
      name: "search_product",
      content: '{"name":"ASUS Vivobook","price":55000,"ram":"16GB","stock":5}',
    },
    {
      type: "tool",
      name: searchToolName,
      content: JSON.stringify([
        { title: "Vivobook comparison", url: retrievedUrl, content: "Price details" },
      ]),
    },
    {
      type: "ai",
      content: `Our store price is INR 55,000. Online results vary by configuration. Source: ${retrievedUrl}`,
    },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Compare the ASUS Vivobook with online prices.",
    });
    assert.equal(response.status, 200);
    assert.ok((await response.json()).response.includes(retrievedUrl));
  });
});

test("comparison must execute Tavily and verify named products with internal tools", async () => {
  const missingInternalResult = createAgent([
    {
      type: "tool",
      name: searchToolName,
      content: JSON.stringify([{ url: retrievedUrl }]),
    },
    { type: "ai", content: `Comparison details. ${retrievedUrl}` },
  ]);
  const app = createApp({
    agent: missingInternalResult.agent,
    searchToolName,
  });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Compare the ASUS Vivobook with online prices.",
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /verify the requested product/i);
  });
});

test("market-research requests cannot return answers without Tavily execution", async () => {
  const { agent } = createAgent([
    {
      type: "tool",
      name: "search_product",
      content: JSON.stringify({
        found: true,
        product: { name: "ASUS Vivobook", price: 55000 },
      }),
    },
    { type: "ai", content: "Store and online prices vary." },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Compare the ASUS Vivobook with online prices.",
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /external market information/i);
  });
});

test("appends retrieved sources when the agent omits citation links", async () => {
  const { agent } = createAgent([
    {
      type: "tool",
      name: "search_product",
      content: JSON.stringify({ name: "Laptop", price: 55000 }),
    },
    {
      type: "tool",
      name: searchToolName,
      content: JSON.stringify([{ url: retrievedUrl, title: "External listing" }]),
    },
    { type: "ai", content: "External prices vary by configuration." },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Compare online offers for a laptop.",
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.match(body.response, /External sources:/);
    assert.ok(body.response.includes(retrievedUrl));
  });
});

test("rejects citations unsupported by Tavily results", async () => {
  const { agent } = createAgent([
    {
      type: "tool",
      name: searchToolName,
      content: JSON.stringify([{ url: retrievedUrl }]),
    },
    {
      type: "ai",
      content: "This price is current. https://fabricated.example/offer",
    },
  ]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await postShoppingQuestion(baseUrl, {
      prompt: "Find current online offers.",
    });
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /could not be verified/i);
  });
});

test("rejects empty prompt before invoking the agent", async () => {
  const { agent, requests } = createAgent([]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    for (const body of [{}, { prompt: " " }, { prompt: 2 }, []]) {
      const response = await postShoppingQuestion(baseUrl, body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, "string");
    }
  });

  assert.equal(requests.length, 0);
});

test("malformed JSON receives a JSON 400 response", async () => {
  const { agent } = createAgent([]);
  const app = createApp({ agent, searchToolName });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/shopping/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"prompt":',
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test("empty AI output and upstream failures return 502", async () => {
  const cases = [
    {
      messages: [
        {
          type: "tool",
          name: "search_product",
          content: JSON.stringify({ name: "Laptop", price: 55000 }),
        },
        { type: "ai", content: " " },
      ],
      expected: /usable shopping answer/i,
    },
    {
      messages: new Error("provider details must not reach the client"),
      expected: /answer this shopping question/i,
    },
  ];

  for (const scenario of cases) {
    const { agent } = createAgent(scenario.messages);
    const app = createApp({ agent, searchToolName });

    await withServer(app, async (baseUrl) => {
      const response = await postShoppingQuestion(baseUrl, {
        prompt: "What laptop should I buy?",
      });
      assert.equal(response.status, 502);
      assert.match((await response.json()).error, scenario.expected);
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
