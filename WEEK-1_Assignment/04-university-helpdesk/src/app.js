import express from "express";
import { buildHelpdeskMessage } from "./agent.js";
import { extractFinalAnswer } from "./agent-result.js";

function validatePrompt(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }

  if (typeof body.prompt !== "string" || body.prompt.trim() === "") {
    return "prompt must be a non-empty string.";
  }

  return null;
}

function errorName(error) {
  return error instanceof Error ? error.name : "UnknownError";
}

export function createApp({ agent }) {
  if (typeof agent?.invoke !== "function") {
    throw new TypeError("agent must provide an invoke function.");
  }

  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/helpdesk/chat", async (req, res) => {
    const validationError = validatePrompt(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    try {
      const result = await agent.invoke({
        messages: [
          {
            role: "user",
            content: buildHelpdeskMessage(req.body.prompt.trim()),
          },
        ],
      });
      const response = extractFinalAnswer(result);

      if (!response) {
        console.error("University helpdesk agent returned an empty final answer.");
        return res.status(502).json({
          error: "The AI service did not return a usable helpdesk answer.",
        });
      }

      return res.status(200).json({ response });
    } catch (error) {
      console.error(`University helpdesk request failed (${errorName(error)}).`);
      return res.status(502).json({
        error: "Unable to answer this helpdesk request right now.",
      });
    }
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    if (error?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must contain valid JSON." });
    }

    if (error?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large." });
    }

    console.error(`Request parsing failed (${errorName(error)}).`);
    return res.status(500).json({ error: "An internal server error occurred." });
  });

  return app;
}
