// Prints what the model would receive at each stage, using a stand-in model and
// synthetic prompts (no API key, no network). Run: npm run trace
import { statelessChat } from "./stateless.js";
import { createArrayChat } from "./array.js";
import { buildMessages } from "../prompts/tutor.js";
import { appendTurn, getHistory } from "../services/memory.service.js";

const show = (label, messages) => {
  console.log(`\n${label}  (${messages.length} messages sent to the model)`);
  messages.forEach((m, i) => console.log(`  ${i + 1}. ${m.role.padEnd(9)} ${m.content.replace(/\s+/g, " ").slice(0, 60)}`));
};
const fake = (log) => async (messages) => { log(messages); return "(stand-in reply)"; };

const labelled = (labels) => { let n = 0; return fake((m) => show(labels[n++], m)); };

console.log("== STAGE 1: stateless (system + current prompt only) ==");
const s1 = statelessChat(labelled(["Call 1: 'Explain closures with a small example.'", "Call 2: 'Explain it again.'  -> the first example is gone"]));
await s1("Explain closures with a small example.");
await s1("Explain it again.");

console.log("\n== STAGE 2: one global array (remembers, but is shared by every caller) ==");
const s2 = createArrayChat(labelled(["Chat A: first message", "Chat B: first message, yet it already carries chat A's messages"]));
await s2("[chat A] My preferred language is JavaScript.");
await s2("[chat B] My preferred language is Python. Which language do I prefer?");

console.log("\n== STAGE 3: Map keyed by conversation ID ==");
appendTurn("chat-A", "My preferred language is JavaScript.", "(stand-in reply)");
show("Chat B, first message: nothing from A", buildMessages(getHistory("chat-B"), "My preferred language is Python. Which do I prefer?"));
show("Chat A, follow-up: only A's own history", buildMessages(getHistory("chat-A"), "Which language do I prefer?"));
