import express from "express";
import { buildSupportPrompt } from "./prompt.js";

const ALLOWED_TONES = new Set(["professional", "friendly", "apologetic"]);

function validateSupportRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }

  for (const field of ["customerName", "complaint"]) {
    if (typeof body[field] !== "string" || body[field].trim() === "") {
      return `${field} must be a non-empty string.`;
    }
  }

  if (typeof body.tone !== "string" || !ALLOWED_TONES.has(body.tone.trim().toLowerCase())) {
    return "tone must be professional, friendly, or apologetic.";
  }

  return null;
}

function errorName(error) {
  return error instanceof Error ? error.name : "UnknownError";
}

export function createApp({ generateReply }) {
  if (typeof generateReply !== "function") {
    throw new TypeError("generateReply must be a function.");
  }

  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/support/reply", async (req, res) => {
    const validationError = validateSupportRequest(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const prompt = buildSupportPrompt({
      customerName: req.body.customerName.trim(),
      complaint: req.body.complaint.trim(),
      tone: req.body.tone.trim().toLowerCase(),
    });

    try {
      const generatedText = await generateReply(prompt);
      if (typeof generatedText !== "string" || generatedText.trim() === "") {
        console.error("Gemini returned an empty customer support reply.");
        return res.status(502).json({
          error: "The AI service did not return a usable reply.",
        });
      }

      return res.status(200).json({ response: generatedText.trim() });
    } catch (error) {
      console.error(`Customer support generation failed (${errorName(error)}).`);
      return res.status(502).json({
        error: "Unable to generate a support reply right now.",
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
