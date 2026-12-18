// STAGE 1: stateless. Each call sees only the system prompt and the current prompt.
import { buildMessages } from "../prompts/tutor.js";

export const statelessChat = (ask) => (prompt) => ask(buildMessages([], prompt));
