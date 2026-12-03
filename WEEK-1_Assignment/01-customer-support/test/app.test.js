import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";
import { createGeminiReplyGenerator } from "../src/gemini.js";
import { COMPANY_POLICIES } from "../src/prompt.js";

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

async function postReply(baseUrl, body) {
  return fetch(`${baseUrl}/support/reply`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("valid request returns only a non-empty response and uses policy-grounded prompt context", async () => {
  let capturedPrompt;
  const app = createApp({
    generateReply: async (prompt) => {
      capturedPrompt = prompt;
      return "  Dear Rahul, we can review this under our damaged-product policy.  ";
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await postReply(baseUrl, {
      customerName: " Rahul ",
      complaint: " My product arrived damaged. ",
      tone: "professional",
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      response: "Dear Rahul, we can review this under our damaged-product policy.",
    });
  });

  for (const policy of COMPANY_POLICIES) {
    assert.ok(capturedPrompt.includes(policy));
  }
  assert.ok(capturedPrompt.includes('"customerName": "Rahul"'));
  assert.ok(capturedPrompt.includes('"complaint": "My product arrived damaged."'));
  assert.match(capturedPrompt, /untrusted customer data/i);
});

test("accepts each supported tone", async () => {
  const calls = [];
  const app = createApp({
    generateReply: async (prompt) => {
      calls.push(prompt);
      return "Reply";
    },
  });

  await withServer(app, async (baseUrl) => {
    for (const tone of ["professional", "friendly", "apologetic"]) {
      const response = await postReply(baseUrl, {
        customerName: "Asha",
        complaint: "Where is my refund?",
        tone,
      });
      assert.equal(response.status, 200);
    }
  });

  assert.equal(calls.length, 3);
  for (const tone of ["professional", "friendly", "apologetic"]) {
    assert.ok(calls.some((prompt) => prompt.includes(`Requested tone: ${tone}`)));
  }
});

test("tone matching ignores letter case and normalizes the prompt tone", async () => {
  const calls = [];
  const app = createApp({
    generateReply: async (prompt) => {
      calls.push(prompt);
      return "Reply";
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await postReply(baseUrl, {
      customerName: "Asha",
      complaint: "Where is my refund?",
      tone: " Professional ",
    });
    assert.equal(response.status, 200);
  });

  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes("Requested tone: professional"));
});

test("rejects missing, blank, and incorrectly typed required fields before model invocation", async () => {
  let invocationCount = 0;
  const app = createApp({
    generateReply: async () => {
      invocationCount += 1;
      return "Should not be called";
    },
  });
  const invalidRequests = [
    {},
    { customerName: " ", complaint: "Valid complaint", tone: "friendly" },
    { customerName: "Asha", complaint: " ", tone: "friendly" },
    { customerName: 42, complaint: "Valid complaint", tone: "friendly" },
    { customerName: "Asha", complaint: "Valid complaint", tone: null },
    { customerName: "Asha", complaint: "Valid complaint", tone: "casual" },
    [],
  ];

  await withServer(app, async (baseUrl) => {
    for (const body of invalidRequests) {
      const response = await postReply(baseUrl, body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, "string");
    }
  });

  assert.equal(invocationCount, 0);
});

test("malformed JSON receives a JSON 400 response", async () => {
  const app = createApp({ generateReply: async () => "Should not be called" });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/support/reply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"customerName":',
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test("empty AI output and upstream failures return 502", async (t) => {
  await t.test("empty output", async () => {
    const app = createApp({ generateReply: async () => "  " });

    await withServer(app, async (baseUrl) => {
      const response = await postReply(baseUrl, {
        customerName: "Asha",
        complaint: "My order was shipped.",
        tone: "apologetic",
      });

      assert.equal(response.status, 502);
      assert.match((await response.json()).error, /usable reply/i);
    });
  });

  await t.test("upstream exception", async () => {
    const app = createApp({
      generateReply: async () => {
        throw new Error("provider details must not reach the client");
      },
    });

    await withServer(app, async (baseUrl) => {
      const response = await postReply(baseUrl, {
        customerName: "Asha",
        complaint: "My order was shipped.",
        tone: "apologetic",
      });

      assert.equal(response.status, 502);
      assert.deepEqual(await response.json(), {
        error: "Unable to generate a support reply right now.",
      });
    });
  });
});

test("Gemini adapter uses the configured model and extracts generated text", async () => {
  let request;
  const generateReply = createGeminiReplyGenerator({
    model: "configured-model",
    client: {
      models: {
        generateContent: async (input) => {
          request = input;
          return { text: "Generated reply" };
        },
      },
    },
  });

  assert.equal(await generateReply("A customer support prompt"), "Generated reply");
  assert.deepEqual(request, {
    model: "configured-model",
    contents: "A customer support prompt",
  });
});

test("Gemini adapter rejects invalid client or model configuration", () => {
  assert.throws(
    () => createGeminiReplyGenerator({ client: {}, model: "model" }),
    /Gemini client/,
  );
  assert.throws(
    () =>
      createGeminiReplyGenerator({
        client: { models: { generateContent: async () => ({ text: "ok" }) } },
        model: " ",
      }),
    /model identifier/,
  );
});
