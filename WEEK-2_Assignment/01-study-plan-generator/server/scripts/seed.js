// Seeds synthetic demo data for the Week 2 assignment (local use only).
//   npm run seed
// Creates (or resets) one demo account and its goals. Other accounts are untouched.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User, Session } from "../models/User.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import Conversation from "../models/Conversation.js";
import { hashPassword } from "../services/auth.service.js";

export const DEMO_EMAIL = "demo@studypilot.test";
export const DEMO_PASSWORD = "studypilot-demo";

// Midnight UTC, `offset` calendar days from today (the date picker stores dates this way).
function utcDate(offset) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
}

await connectDB();
await Promise.all([User.init(), Session.init(), StudyPlan.init()]);

let user = await User.findOne({ email: DEMO_EMAIL });
if (user) {
  await Promise.all([
    StudyGoal.deleteMany({ owner: user._id }),
    StudyPlan.deleteMany({ owner: user._id }),
    Conversation.deleteMany({ owner: user._id }),
  ]);
} else {
  user = await User.create({ email: DEMO_EMAIL, passwordHash: await hashPassword(DEMO_PASSWORD) });
}

const goals = await StudyGoal.create([
  // The brief's starter goal: 4 calendar days after today -> 5 inclusive days, 7.5 h.
  { owner: user._id, subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline: utcDate(4), hoursPerDay: 1.5, proficiency: "Beginner" },
  // Edge case: deadline today -> a one-day plan.
  { owner: user._id, subject: "JavaScript interview revision", topics: ["Closures", "Promises", "Event loop"], deadline: utcDate(0), hoursPerDay: 2, proficiency: "Intermediate" },
  // Edge case: 41 inclusive days -> rejected before any model call.
  { owner: user._id, subject: "Node.js APIs", topics: ["Express", "MongoDB", "Testing"], deadline: utcDate(40), hoursPerDay: 1, proficiency: "Beginner" },
]);

console.log(`Seeded ${DEMO_EMAIL} (password: ${DEMO_PASSWORD}) with ${goals.length} goals:`);
for (const g of goals) {
  console.log(`  ${g.subject.padEnd(30)} due ${g.deadline.toISOString().slice(0, 10)}  ${g.hoursPerDay} h/day  id ${g.id}`);
}
await mongoose.disconnect();
