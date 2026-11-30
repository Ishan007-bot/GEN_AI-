import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createApp } from "./app.js";

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in the environment.`);
  }

  return value;
}

const apiKey = requiredEnvironmentValue("GEMINI_API_KEY");
const model = requiredEnvironmentValue("GEMINI_MODEL");
const port = Number(process.env.PORT || 3002);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const llm = new ChatGoogle({ apiKey, model });
const app = createApp({ llm });

app.listen(port, () => {
  console.log(`Interview feedback system listening on port ${port}.`);
});
