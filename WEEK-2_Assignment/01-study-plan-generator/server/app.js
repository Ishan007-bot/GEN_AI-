import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import goals from "./routes/goals.js";
import plans from "./routes/plans.js";
import ai from "./routes/ai.js";
import auth, { apiGuard, requireUser } from "./routes/auth.js";

// The Express app without a database connection or port, so tests can use the
// exact production middleware stack. index.js connects MongoDB and listens.
const app = express();
app.use(cors({ credentials: true, origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
// A confirmed plan may hold 50,000 characters; in non-Latin scripts that is up
// to ~150 KB of UTF-8, so the limit must sit above the old 100 KB.
app.use(express.json({ limit: "256kb" }));
app.get("/", (req, res) => res.json({ message: "StudyPilot API is running" }));
app.use("/api", cookieParser(), apiGuard);
app.use("/api/auth", auth);
app.use("/api", requireUser);
app.use("/api/goals", goals);
app.use("/api/plans", plans);
app.use("/api/ai", ai);
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "Request body is too large" });
  if (
    err.name === "ValidationError" ||
    err.name === "CastError" ||
    err.status === 400
  )
    return res.status(400).json({ error: err.message });
  console.error(err.name);
  res.status(500).json({ error: "Server error" });
});

export default app;
