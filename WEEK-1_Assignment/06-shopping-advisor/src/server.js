import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { createShoppingAdvisorAgent } from "./agent.js";
import { createApp } from "./app.js";
import { createShoppingTools } from "./tools.js";

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in the environment.`);
  }

  return value;
}

const apiKey = requiredEnvironmentValue("GEMINI_API_KEY");
const modelName = requiredEnvironmentValue("GEMINI_MODEL");
requiredEnvironmentValue("TAVILY_API_KEY");
const port = Number(process.env.PORT || 3006);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const model = new ChatGoogle({ apiKey, model: modelName });
const searchTool = new TavilySearch({
  maxResults: 5,
  searchDepth: "advanced",
  topic: "general",
});
const agent = createShoppingAdvisorAgent({
  model,
  tools: [...createShoppingTools(), searchTool],
});
const app = createApp({ agent, searchToolName: searchTool.name });

app.listen(port, () => {
  console.log(`Shopping advisor listening on port ${port}.`);
});
