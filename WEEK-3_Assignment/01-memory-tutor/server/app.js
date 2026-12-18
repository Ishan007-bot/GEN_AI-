import "dotenv/config";
import express from "express";
import cors from "cors";
import { chat, clearConversation } from "./controllers/tutor.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5176" }));
app.use(express.json({ limit: "64kb" }));
app.get("/", (req, res) => res.json({ message: "Memory tutor API is running" }));
app.post("/api/tutor/chat", chat);
app.delete("/api/tutor/conversations/:id", clearConversation);
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large" });
  if (err.status === 400) return res.status(400).json({ error: "Malformed JSON body" });
  console.error(`[error] ${err.name}`);
  res.status(500).json({ error: "Server error" });
});
export default app;
