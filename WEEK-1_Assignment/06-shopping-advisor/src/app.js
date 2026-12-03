import express from "express";
import { buildShoppingMessage } from "./agent.js";
import {
  extractFinalAnswer,
  getToolResults,
  getRetrievedUrls,
  verifyAndAppendExternalSources,
} from "./agent-result.js";
import { products } from "./products.js";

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

    const prompt = req.body.prompt.trim();
    try {
      const result = await agent.invoke({
        messages: [
          {
            role: "user",
            content: buildShoppingMessage(prompt),
          },
        ],
      });

      // Store tools log their own inputs; log the web-search queries here so
      // every external search is visible in the server log too.
      for (const call of getToolCalls(result, searchToolName)) {
        const args = JSON.stringify(call.args ?? {}).replace(/[\r\n]/g, " ").slice(0, 300);
        console.info(`Shopping tool executed: ${call.name} args=${args}`);
      }

      const searchResults = getToolResults(result, searchToolName);
      const internalToolResults = getInternalToolResults(result);
      if (requiresExternalSearch(prompt) && searchResults.length === 0) {
        console.error("Shopping advisor did not execute Tavily for requested market research.");
        return res.status(502).json({
          error: "Unable to retrieve verified external market information right now.",
        });
      }

      const mentionedProductNames = getMentionedProductNames(prompt);
      if (
        mentionedProductNames.length > 0 &&
        !mentionedProductNames.every((name) =>
          internalToolResults.some((message) =>
            toolResultMentionsProduct(message, name),
          ),
        )
      ) {
        console.error("Shopping advisor did not verify a named product with store tools.");
        return res.status(502).json({
          error: "Unable to verify the requested product against the store catalogue.",
        });
      }

      if (requiresStoreEvidence(prompt) && internalToolResults.length === 0) {
        console.error("Shopping advisor did not execute an internal store tool.");
        return res.status(502).json({
          error: "Unable to verify store catalogue information for this request.",
        });
      }

      let response = extractFinalAnswer(result);
      if (!response) {
        console.error("Shopping advisor returned an empty final answer.");
        return res.status(502).json({
          error: "The AI service did not return a usable shopping answer.",
        });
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

function getToolCalls(result, toolName) {
  if (!Array.isArray(result?.messages)) {
    return [];
  }

  return result.messages
    .filter((message) => {
      const type =
        typeof message?.getType === "function" ? message.getType() : message?.type;
      return type === "ai";
    })
    .flatMap((message) => message.tool_calls ?? [])
    .filter((call) => call.name === toolName);
}

function getResponseUrls(response) {
  const matches = response.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
  return matches;
}

function getInternalToolResults(result) {
  return ["search_product", "filter_products", "check_stock", "calculate_combined_price"].flatMap((name) =>
    getToolResults(result, name),
  );
}

// Only explicit requests for outside-the-store evidence require Tavily. A plain
// "compare X and Y" can be answered from the catalogue alone, so the word
// "compare" by itself must not force a web search.
function requiresExternalSearch(prompt) {
  return /\b(online|internet|web|market (?:research|prices?|rates?)|current market|external (?:prices?|sources?)|other (?:stores|retailers|websites)|e-?commerce sites?)\b/i.test(
    prompt,
  );
}

function requiresStoreEvidence(prompt) {
  const mentionsStoreCategory = /\b(laptops?|accessories|store|catalog(?:ue)?)\b/i.test(
    prompt,
  );
  const asksForStoreFacts =
    /\b(price|cost|stock|available|availability|buy|purchase|recommend|under|within|budget|compare)\b/i.test(
      prompt,
    );
  return mentionsStoreCategory && asksForStoreFacts;
}

function getMentionedProductNames(prompt) {
  const normalizedPrompt = normalizeForMatch(prompt);
  return products
    .map((product) => product.name)
    .filter((name) => normalizedPrompt.includes(normalizeForMatch(name)));
}

function normalizeForMatch(value) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function toolResultMentionsProduct(message, productName) {
  let content = message.content;
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      return normalizeForMatch(content).includes(normalizeForMatch(productName));
    }
  }

  const values = [];
  collectStringValues(content, values);
  return values.some((value) =>
    normalizeForMatch(value).includes(normalizeForMatch(productName)),
  );
}

function collectStringValues(value, values) {
  if (typeof value === "string") {
    values.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {
      collectStringValues(item, values);
    }
  } else if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectStringValues(item, values);
    }
  }
}
