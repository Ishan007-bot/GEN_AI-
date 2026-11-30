import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { createApp } from "./app.js";
import { createGeminiReplyGenerator } from "./gemini.js";

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in the environment.`);
  }

  return value;
}

const apiKey = requiredEnvironmentValue("GEMINI_API_KEY");
const model = requiredEnvironmentValue("GEMINI_MODEL");
const port = Number(process.env.PORT || 3001);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const client = new GoogleGenAI({ apiKey });
const generateReply = createGeminiReplyGenerator({ client, model });
const app = createApp({ generateReply });

app.listen(port, () => {
  console.log(`Customer support assistant listening on port ${port}.`);
});
