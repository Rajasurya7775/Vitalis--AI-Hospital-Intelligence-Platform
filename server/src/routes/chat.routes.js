/**
 * CHAT LAYER — a thin conversational interface onto the intelligence engine.
 * It is not a general-purpose chatbot: every answer is produced by the
 * tool-calling agent in lib/ai.js, which can only read engine output.
 */
import express from "express";
import { randomUUID } from "crypto";
import { z } from "zod";
import { ChatMessage } from "../models/index.js";
import { requireAuth, requireStaff } from "../middleware/auth.js";
import { AiError, aiConfigured, runIntelligenceAgent } from "../lib/ai.js";

const router = express.Router();
router.use(requireAuth, requireStaff);

router.get("/conversations/:id", async (req, res) => {
  const messages = await ChatMessage.find({
    user: req.user.id,
    conversationId: req.params.id,
  })
    .sort({ createdAt: 1 })
    .lean();
  res.json({ conversationId: req.params.id, messages });
});

router.post("/", async (req, res) => {
  const parsed = z
    .object({
      message: z.string().min(1).max(1000),
      conversationId: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A message is required" });
  if (!aiConfigured())
    return res.status(503).json({ error: "AI is not configured on this server." });

  const conversationId = parsed.data.conversationId || randomUUID();

  // The model is stateless — replay the whole conversation every turn.
  const history = await ChatMessage.find({ user: req.user.id, conversationId })
    .sort({ createdAt: 1 })
    .limit(40)
    .lean();

  await ChatMessage.create({
    user: req.user.id,
    conversationId,
    role: "user",
    content: parsed.data.message,
  });

  try {
    const { text, usedTools, facts } = await runIntelligenceAgent([
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: parsed.data.message },
    ]);

    await ChatMessage.create({
      user: req.user.id,
      conversationId,
      role: "assistant",
      content: text,
      facts,
    });

    res.json({ conversationId, reply: text, usedTools, facts });
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

export default router;
