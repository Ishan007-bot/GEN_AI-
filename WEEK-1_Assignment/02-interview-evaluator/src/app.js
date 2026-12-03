import express from "express";
import { extractMessageText } from "./message-text.js";
import { buildEvaluationPrompt } from "./prompt.js";

const REQUIRED_FIELDS = [
  "topic",
  "difficulty",
  "question",
  "candidateAnswer",
];

function validateEvaluationRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }

  for (const field of REQUIRED_FIELDS) {
    if (typeof body[field] !== "string" || body[field].trim() === "") {
      return `${field} must be a non-empty string.`;
    }
  }

  if (
    body.referenceAnswer !== undefined &&
    (typeof body.referenceAnswer !== "string" || body.referenceAnswer.trim() === "")
  ) {
    return "referenceAnswer, when provided, must be a non-empty string.";
  }

  return null;
}

function errorName(error) {
  return error instanceof Error ? error.name : "UnknownError";
}

export function createApp({ llm }) {
  if (typeof llm?.invoke !== "function") {
    throw new TypeError("llm must provide an invoke function.");
  }

  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/interview/evaluate", async (req, res) => {
    const validationError = validateEvaluationRequest(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const prompt = buildEvaluationPrompt({
      ...Object.fromEntries(
        REQUIRED_FIELDS.map((field) => [field, req.body[field].trim()]),
      ),
      referenceAnswer: req.body.referenceAnswer?.trim(),
    });

    try {
      const message = await llm.invoke(prompt);
      const response = extractMessageText(message).trim();
      if (response === "") {
        console.error("LangChain returned an empty interview evaluation.");
        return res.status(502).json({
          error: "The AI service did not return a usable evaluation.",
        });
      }

      return res.status(200).json({ response });
    } catch (error) {
      console.error(`Interview evaluation failed (${errorName(error)}).`);
      return res.status(502).json({
        error: "Unable to evaluate this answer right now.",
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
