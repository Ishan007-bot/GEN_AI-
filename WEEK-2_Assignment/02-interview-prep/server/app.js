import "dotenv/config";
import express from "express";
import cors from "cors";
import profiles from "./routes/profiles.js";
import practice from "./routes/practice.js";

// The Express app without a database connection or port, so tests can use the
// exact production middleware stack. index.js connects MongoDB and listens.
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5174" }));
// An answer may hold 8,000 characters (~24 KB of UTF-8 in non-Latin scripts).
app.use(express.json({ limit: "256kb" }));
app.get("/", (req, res) => res.json({ message: "Interview Prep API is running" }));
app.use("/api/profiles", profiles);
app.use("/api/practice", practice);
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large" });
  // Malformed JSON bodies (body-parser sets status 400) and Mongoose validation
  // problems are the caller's mistake.
  if (err.name === "ValidationError" || err.name === "CastError" || err.status === 400) {
    return res.status(400).json({ error: err.message });
  }
  // Anything else, including database failures, is a 500 with no internals.
  console.error(`[error] ${err.name}`);
  res.status(500).json({ error: "Server error" });
});

export default app;
