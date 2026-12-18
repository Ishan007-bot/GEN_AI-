import "dotenv/config";
import { ChatGoogle } from "@langchain/google";


if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in .env");
}

// Configurable through .env; defaults to the model used in class.
export const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export const llm = new ChatGoogle({
  model,
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens : 5000
  
});

console.log("LangChain Gemini model initialized");
