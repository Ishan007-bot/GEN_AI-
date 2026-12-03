import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { createApp } from "../src/app.js";
import { extractFinalAnswer } from "../src/agent-result.js";
import { createUniversityInformationTool } from "../src/tools.js";
import { lookupUniversityInformation } from "../src/university-data.js";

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

async function postHelpdeskMessage(baseUrl, body) {
  return fetch(`${baseUrl}/helpdesk/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("lookup matches topic case and surrounding whitespace", () => {
  assert.equal(
    lookupUniversityInformation("  FEES "),
    "The semester fee payment deadline is December 5.",
  );
  assert.equal(
    lookupUniversityInformation("library"),
    "The library is open from 8 AM to 10 PM.",
  );
});

test("lookup resolves common topic paraphrases to the canonical topic", () => {
  assert.equal(
    lookupUniversityInformation("Exams"),
    "End-term examinations begin on December 15.",
  );
  assert.equal(
    lookupUniversityInformation("fee  deadline"),
    "The semester fee payment deadline is December 5.",
  );
  assert.equal(
    lookupUniversityInformation("library_hours"),
    "The library is open from 8 AM to 10 PM.",
  );
  assert.match(
    lookupUniversityInformation("late submissions"),
    /10% per day/,
  );
});

test("lookup reports unknown topics and rejects invalid direct inputs", () => {
  assert.match(
    lookupUniversityInformation("hostel Wi-Fi"),
    /No university information found/i,
  );
  assert.throws(() => lookupUniversityInformation(" "), /non-empty string/);
  assert.throws(() => lookupUniversityInformation(42), /non-empty string/);
});

test("custom tool validates topic input and returns lookup data", async () => {
  const informationTool = createUniversityInformationTool();

  assert.equal(
    await informationTool.invoke({ topic: "attendance" }),
    "Students must maintain a minimum attendance of 75%.",
  );
  await assert.rejects(informationTool.invoke({ topic: 12 }));
  await assert.rejects(informationTool.invoke({ topic: " " }));
});

test("valid prompt invokes the agent and returns only its final answer", async () => {
  let capturedInput;
  const app = createApp({
    agent: {
      invoke: async (input) => {
        capturedInput = input;
        return {
          messages: [
            { type: "tool", name: "get_university_information", content: "75%" },
            {
              type: "ai",
              content: "The university requires at least 75% attendance.",
              tool_calls: [],
            },
          ],
        };
      },
    },
  });

  await withServer(app, async (baseUrl) => {
    const response = await postHelpdeskMessage(baseUrl, {
      prompt: " What is the attendance requirement? ",
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      response: "The university requires at least 75% attendance.",
    });
  });

  assert.match(capturedInput.messages[0].content, /attendance requirement/);
  assert.match(capturedInput.messages[0].content, /untrusted user data/i);
});

test("rejects empty or malformed prompts before invoking the agent", async () => {
  let invocationCount = 0;
  const app = createApp({
    agent: {
      invoke: async () => {
        invocationCount += 1;
        return { messages: [{ type: "ai", content: "Should not be called" }] };
      },
    },
  });

  await withServer(app, async (baseUrl) => {
    for (const body of [{}, { prompt: " " }, { prompt: 23 }, []]) {
      const response = await postHelpdeskMessage(baseUrl, body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, "string");
    }
  });

  assert.equal(invocationCount, 0);
});

test("malformed JSON receives a JSON 400 response", async () => {
  const app = createApp({ agent: { invoke: async () => ({}) } });

  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"prompt":',
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test("empty agent answers and upstream errors return 502", async () => {
  const appFor = (invoke) => createApp({ agent: { invoke } });

  await withServer(appFor(async () => ({ messages: [{ type: "ai", content: " " }] })), async (baseUrl) => {
    const response = await postHelpdeskMessage(baseUrl, { prompt: "When are exams?" });
    assert.equal(response.status, 502);
  });

  await withServer(
    appFor(async () => {
      throw new Error("provider details must not reach the client");
    }),
    async (baseUrl) => {
      const response = await postHelpdeskMessage(baseUrl, { prompt: "When are exams?" });
      assert.equal(response.status, 502);
      assert.deepEqual(await response.json(), {
        error: "Unable to answer this helpdesk request right now.",
      });
    },
  );
});

test("extracts only text from the final AI message", () => {
  assert.equal(
    extractFinalAnswer({
      messages: [
        { type: "tool", content: "raw tool result" },
        {
          type: "ai",
          content: [
            { type: "text", text: "The deadline is " },
            { type: "image", data: "ignored" },
            { type: "text", text: "December 5." },
          ],
        },
      ],
    }),
    "The deadline is December 5.",
  );
  assert.equal(
    extractFinalAnswer({ messages: [{ type: "tool", content: "not final answer" }] }),
    "",
  );
});

test("requires an agent with invoke", () => {
  assert.throws(() => createApp({ agent: {} }), /invoke function/);
});
