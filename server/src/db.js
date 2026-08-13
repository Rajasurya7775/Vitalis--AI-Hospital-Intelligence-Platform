import mongoose from "mongoose";

let cachedConnection = null;

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (cachedConnection) {
    return cachedConnection;
  }
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log("[db] connected:", mongoose.connection.name);
  cachedConnection = mongoose.connection;
  return cachedConnection;
}
