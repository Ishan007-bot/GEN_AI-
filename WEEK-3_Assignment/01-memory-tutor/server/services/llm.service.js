import "dotenv/config";
import { ChatGoogle } from "@langchain/google";

if (!process.env.GEMINI_API_KEY) {
  throw new Error("Missing GEMINI_API_KEY in .env");
}

// Configurable through .env; defaults to the model used in class.
export const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

// One shared model instance for every AI role. Tests replace its `invoke`.
export const llm = new ChatGoogle({
  model,
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.2,
  maxOutputTokens: 5000,
});

console.log("LangChain Gemini model initialized");

// The reusable invocation layer: sends the messages and returns ONLY the final
// text, never the provider response object or its metadata. One log line per
// call is the evidence that the model ran; it records the role, timing and size
// only, never prompts, answers or keys. Throws on a provider error or empty text.
export async function generateText(role, messages, detail = "") {
  const started = Date.now();
  let result;
  try {
    result = await llm.invoke(messages);
  } catch (error) {
    console.error(`[ai] ${role} model call failed after ${Date.now() - started} ms (${error?.name ?? "Error"})`);
    throw error;
  }
  const text = typeof result?.text === "string" ? result.text.trim() : "";
  console.info(`[ai] ${role} model call${detail ? `: ${detail}` : ""}, ${Date.now() - started} ms, ${text.length} chars`);
  if (!text) throw new Error(`The ${role} returned an empty response`);
  return text;
}
