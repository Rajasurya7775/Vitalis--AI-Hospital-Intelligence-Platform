import "dotenv/config";
import cors from "cors";
import express from "express";
import morgan from "morgan";

import { connectDB } from "./db.js";
import authRoutes from "./routes/auth.routes.js";
import hospitalRoutes from "./routes/hospital.routes.js";
import intelligenceRoutes from "./routes/intelligence.routes.js";
import chatRoutes from "./routes/chat.routes.js";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") ?? "*" }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("tiny"));

// Ensure DB is connected for every request (essential for Serverless)
app.use(async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("[db] connection failed:", err.message);
    next(err);
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, uptime: process.uptime() }));
app.use("/api/auth", authRoutes);
app.use("/api/hospital", hospitalRoutes);
app.use("/api/intelligence", intelligenceRoutes);
app.use("/api/chat", chatRoutes);

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error("[error]", err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

// Only listen when running locally, not in Vercel Serverless environment
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => console.log(`[api] listening on :${port}`));
}

export default app;
