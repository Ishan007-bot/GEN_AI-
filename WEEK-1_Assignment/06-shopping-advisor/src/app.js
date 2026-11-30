import express from "express";
import { buildShoppingMessage } from "./agent.js";
import {
  extractFinalAnswer,
  getToolResults,
  getRetrievedUrls,
  verifyAndAppendExternalSources,
} from "./agent-result.js";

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

export function createApp({ agent, searchToolName }) {
  if (typeof agent?.invoke !== "function") {
    throw new TypeError("agent must provide an invoke function.");
  }
  if (typeof searchToolName !== "string" || searchToolName.trim() === "") {
    throw new TypeError("A Tavily search tool name is required.");
  }

  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/shopping/chat", async (req, res) => {
    const validationError = validatePrompt(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    try {
      const result = await agent.invoke({
        messages: [
          {
            role: "user",
            content: buildShoppingMessage(req.body.prompt.trim()),
          },
        ],
      });

      const searchResults = getToolResults(result, searchToolName);
      let response = extractFinalAnswer(result);
      if (!response) {
        console.error("Shopping advisor returned an empty final answer.");
        return res.status(502).json({
          error: "The AI service did not return a usable shopping answer.",
        });
      }

      for (const message of getAllToolResults(result)) {
        console.info(`Shopping agent executed tool: ${message.name}.`);
      }

      if (searchResults.length > 0) {
        console.info(`Tavily Search executed (${searchResults.length} result(s)).`);
        const retrievedUrls = getRetrievedUrls(searchResults);
        const verifiedResponse = verifyAndAppendExternalSources(
          response,
          retrievedUrls,
        );
        if (!verifiedResponse) {
          console.error("Shopping answer included an unverified external source.");
          return res.status(502).json({
            error: "The AI service returned external sources that could not be verified.",
          });
        }
        response = verifiedResponse;
      } else if (getResponseUrls(response).length > 0) {
        console.error("Shopping answer included a URL without Tavily search evidence.");
        return res.status(502).json({
          error: "The AI service returned an external link without search evidence.",
        });
      }

      return res.status(200).json({ response });
    } catch (error) {
      console.error(`Shopping advisor request failed (${errorName(error)}).`);
      return res.status(502).json({
        error: "Unable to answer this shopping question right now.",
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

function getAllToolResults(result) {
  if (!Array.isArray(result?.messages)) {
    return [];
  }

  return result.messages.filter((message) => {
    const type =
      typeof message?.getType === "function" ? message.getType() : message?.type;
    return type === "tool";
  });
}

function getResponseUrls(response) {
  const matches = response.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
  return matches;
}
