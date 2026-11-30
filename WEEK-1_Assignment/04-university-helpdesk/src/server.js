import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createUniversityHelpdeskAgent } from "./agent.js";
import { createApp } from "./app.js";
import { createUniversityInformationTool } from "./tools.js";

function requiredEnvironmentValue(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in the environment.`);
  }

  return value;
}

const apiKey = requiredEnvironmentValue("GEMINI_API_KEY");
const modelName = requiredEnvironmentValue("GEMINI_MODEL");
const port = Number(process.env.PORT || 3004);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const model = new ChatGoogle({ apiKey, model: modelName });
const informationTool = createUniversityInformationTool();
const agent = createUniversityHelpdeskAgent({ model, informationTool });
const app = createApp({ agent });

app.listen(port, () => {
  console.log(`University helpdesk agent listening on port ${port}.`);
});
