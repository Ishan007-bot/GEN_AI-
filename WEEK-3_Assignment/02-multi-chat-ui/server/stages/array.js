// STAGE 2: one global array shared by EVERY caller. It remembers, but it is unsafe:
// chat B receives chat A's messages. Kept only to demonstrate that risk.
import { buildMessages } from "../prompts/tutor.js";

export function createArrayChat(ask) {
  const history = [];
  return async (prompt) => {
    const reply = await ask(buildMessages(history, prompt));
    history.push({ role: "user", content: prompt }, { role: "assistant", content: reply });
    return reply;
  };
}
