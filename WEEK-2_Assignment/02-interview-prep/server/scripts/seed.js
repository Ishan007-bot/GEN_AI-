// Seeds synthetic demo profiles (local use only).
//   npm run seed
// The same role and topics at three experience levels, so the difference in
// question difficulty is easy to compare. Re-running resets only these three
// profiles (and their saved question sets and reviews); other profiles are kept.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";

const TOPICS = ["JavaScript", "React", "browser APIs"];
const SEEDS = [
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: TOPICS }, // the brief's example
  { role: "Frontend Developer", experienceLevel: "Beginner", topics: TOPICS },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: TOPICS },
];

await connectDB();

for (const seed of SEEDS) {
  const old = await InterviewProfile.find({ role: seed.role, experienceLevel: seed.experienceLevel }).select("_id");
  const ids = old.map((p) => p._id);
  if (ids.length) {
    await Promise.all([
      PracticeSet.deleteMany({ profileId: { $in: ids } }),
      AnswerReview.deleteMany({ profileId: { $in: ids } }),
      InterviewProfile.deleteMany({ _id: { $in: ids } }),
    ]);
  }
}

const created = await InterviewProfile.create(SEEDS);
console.log(`Seeded ${created.length} profiles:`);
for (const p of created) {
  console.log(`  ${p.role.padEnd(20)} ${p.experienceLevel.padEnd(13)} ${p.topics.join(", ").padEnd(32)} id ${p.id}`);
}
await mongoose.disconnect();
