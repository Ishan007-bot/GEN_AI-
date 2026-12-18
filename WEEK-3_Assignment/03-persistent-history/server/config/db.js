import mongoose from "mongoose";

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }); // fail fast when MongoDB is down
  console.log("MongoDB connected");
}
