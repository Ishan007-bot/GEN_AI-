import "dotenv/config";
import { connectDB } from "./config/db.js";
import app from "./app.js";

try {
  await connectDB();
  app.listen(process.env.PORT || 8002, () => console.log("API listening on", process.env.PORT || 8002));
} catch (err) {
  console.error("Database startup failed:", err.name);
  process.exit(1);
}
