import "dotenv/config";
import { connectDB } from "./config/db.js";
import app from "./app.js";
import { User, Session } from "./models/User.js";
import StudyPlan from "./models/StudyPlan.js";

try {
  await connectDB();
  // Build unique indexes (accounts, sessions, one plan per confirmed preview).
  await Promise.all([User.init(), Session.init(), StudyPlan.init()]);
  app.listen(process.env.PORT || 8001, () =>
    console.log("API listening on", process.env.PORT || 8001),
  );
} catch (err) {
  console.error("Database startup failed:", err.name);
  process.exit(1);
}
