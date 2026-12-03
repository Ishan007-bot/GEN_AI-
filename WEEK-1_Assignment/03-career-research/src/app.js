import express from "express";
import { buildCareerResearchMessage } from "./agent.js";
import {
  describeToolCalls,
  extractFinalAnswer,
  getRetrievedSourceUrls,
  getSearchToolResults,
  hasRequiredSections,
  verifyAndAppendSources,
} from "./agent-result.js";

const REQUIRED_STRING_FIELDS = ["targetRole", "experienceLevel", "location"];

function validateCareerRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }

  for (const field of REQUIRED_STRING_FIELDS) {
    if (typeof body[field] !== "string" || body[field].trim() === "") {
      return `${field} must be a non-empty string.`;
    }
  }

  if (
    !Array.isArray(body.currentSkills) ||
    body.currentSkills.some(
      (skill) => typeof skill !== "string" || skill.trim() === "",
    )
  ) {
    return "currentSkills must be an array of non-empty strings.";
  }

  if (
    body.weeksAvailable !== undefined &&
    (!Number.isInteger(body.weeksAvailable) ||
      body.weeksAvailable < 1 ||
      body.weeksAvailable > 12)
  ) {
    return "weeksAvailable, when provided, must be an integer from 1 to 12.";
  }

  return null;
}

function normalizeProfile(body) {
  return {
    targetRole: body.targetRole.trim(),
    currentSkills: body.currentSkills.map((skill) => skill.trim()),
    experienceLevel: body.experienceLevel.trim(),
    location: body.location.trim(),
    weeksAvailable: body.weeksAvailable ?? 4,
  };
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

  app.post("/career/analyze", async (req, res) => {
    const validationError = validateCareerRequest(req.body);
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const profile = normalizeProfile(req.body);

    try {
      const result = await agent.invoke({
        messages: [{ role: "user", content: buildCareerResearchMessage(profile) }],
      });

      for (const call of describeToolCalls(result)) {
        console.info(`Agent called tool: ${call}`);
      }

      const searchResults = getSearchToolResults(result, searchToolName);
      if (searchResults.length === 0) {
        console.error("Career research agent did not execute Tavily Search.");
        return res.status(502).json({
          error: "Unable to retrieve verified career research right now.",
        });
      }
      console.info(`Tavily Search executed (${searchResults.length} result(s)).`);

      const retrievedUrls = getRetrievedSourceUrls(searchResults);
      if (retrievedUrls.size === 0) {
        console.error("Tavily Search returned no source URLs.");
        return res.status(502).json({
          error: "Search returned no verifiable source URLs for this request.",
        });
      }

      const answer = extractFinalAnswer(result);
      if (!answer) {
        console.error("Career research agent returned an empty final answer.");
        return res.status(502).json({
          error: "The AI service did not return a usable career analysis.",
        });
      }

      if (!hasRequiredSections(answer)) {
        console.error("Career research agent omitted required answer sections.");
        return res.status(502).json({
          error: "The AI service returned an incomplete career analysis.",
        });
      }

      const response = verifyAndAppendSources(answer, retrievedUrls);
      if (!response) {
        console.error("Career research answer included an unverified source URL.");
        return res.status(502).json({
          error: "The AI service returned source links that could not be verified.",
        });
      }

      return res.status(200).json({ response });
    } catch (error) {
      console.error(`Career research failed (${errorName(error)}).`);
      return res.status(502).json({
        error: "Unable to complete career research right now.",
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
