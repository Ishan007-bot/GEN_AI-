import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";

const port = process.env.PORT || 8013;
await connectDB(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/persistent_history");
app.listen(port, () => console.log(`Tutor API listening on port ${port}`));
