import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createExpenseAssistantAgent } from "./agent.js";
import { createApp } from "./app.js";
import { createExpenseTools } from "./tools.js";

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in the environment.`);
  }

  return value;
}

const apiKey = requiredEnvironmentValue("GEMINI_API_KEY");
const modelName = requiredEnvironmentValue("GEMINI_MODEL");
const port = Number(process.env.PORT || 3005);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const model = new ChatGoogle({ apiKey, model: modelName });
const tools = createExpenseTools();
const agent = createExpenseAssistantAgent({ model, tools });
const app = createApp({ agent });

app.listen(port, () => {
  console.log(`Expense assistant listening on port ${port}.`);
});
