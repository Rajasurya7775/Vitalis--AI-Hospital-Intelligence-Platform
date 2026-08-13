import express from "express";
import { z } from "zod";
import { requireAuth, requireRole, requireStaff } from "../middleware/auth.js";
import { loadOperationalContext } from "../lib/context.js";
import {
  aggregateTrend,
  buildDeptStats,
  detectAnomalies,
  detectBottlenecks,
  detectCareGaps,
  forecast,
  hospitalHealth,
  simulate,
} from "../lib/intelligence.js";
import {
  AiError,
  OPS_SYSTEM,
  narrateFacts,
  summarisePatient,
  aiSmartTriage,
  aiClinicalCopilot,
  aiExecutiveBriefing,
  aiPatientExplainer,
} from "../lib/ai.js";

const router = express.Router();
router.use(requireAuth);

/** Full deterministic intelligence snapshot — no AI involved (Staff only). */
router.get("/", requireStaff, async (_req, res) => {
  const ctx = await loadOperationalContext();
  const stats = buildDeptStats(ctx.metrics, ctx.departments);
  const { stages, insight: bottleneck } = detectBottlenecks(stats);

  res.json({
    generatedAt: new Date().toISOString(),
    health: hospitalHealth(stats),
    stats,
    stages,
    anomalies: detectAnomalies(stats),
    bottleneck,
    prediction: forecast(ctx.metrics),
    gaps: detectCareGaps(ctx.investigations, ctx.followUps),
    trend: aggregateTrend(ctx.metrics),
    dataDays: new Set(ctx.metrics.map((m) => m.metricDate)).size,
  });
});

/** What-if simulator (Staff only). */
router.post("/simulate", requireStaff, async (req, res) => {
  const parsed = z
    .object({
      appointmentDeltaPct: z.number().min(-50).max(100).default(0),
      doctorAvailabilityDeltaPct: z.number().min(-50).max(50).default(0),
      bedCapacityDeltaPct: z.number().min(-30).max(50).default(0),
    })
    .safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Invalid scenario input" });

  const ctx = await loadOperationalContext();
  res.json(simulate(buildDeptStats(ctx.metrics, ctx.departments), parsed.data));
});

/** AI narration of one already-validated insight (Staff only). */
router.post("/explain", requireStaff, async (req, res) => {
  const facts = req.body?.facts;
  if (!facts) return res.status(400).json({ error: "Facts are required" });

  try {
    const text = await narrateFacts(
      `${OPS_SYSTEM}
Answer in exactly these labelled sections, each 1-2 sentences:
OBSERVATION:
ANALYSIS:
LIKELY CONTRIBUTORS: (2-4 "- " lines)
LIKELY IMPACT:
RECOMMENDED REVIEW:`,
      `VALIDATED FACTS (JSON):\n${JSON.stringify(facts).slice(0, 8000)}\n\nQUESTION: ${
        req.body?.question ?? "Why is this happening, and what should be reviewed?"
      }`,
    );
    res.json({ text });
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

/** AI clinical context summary — clinicians only. */
router.post("/patient-context", requireRole("doctor", "admin"), async (req, res) => {
  const patientId = String(req.body?.patientId ?? "");
  if (!patientId) return res.status(400).json({ error: "patientId is required" });
  try {
    res.json(await summarisePatient(patientId));
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * AI Auto-Improvisation Endpoints                                     *
 * ------------------------------------------------------------------ */

/** AI Smart Triage: Analyze symptoms for patients & walk-ins */
router.post("/triage", async (req, res) => {
  const symptoms = String(req.body?.symptoms ?? "").trim();
  if (!symptoms) return res.status(400).json({ error: "Symptoms description is required" });

  try {
    const triageResult = await aiSmartTriage({
      symptoms,
      age: req.body?.age,
      gender: req.body?.gender,
      knownConditions: req.body?.knownConditions,
    });
    res.json(triageResult);
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

/** AI Clinical Co-Pilot: SOAP Notes & Drug Interaction Check (Doctors / Admin) */
router.post("/clinical-copilot", requireRole("doctor", "admin"), async (req, res) => {
  const roughNotes = String(req.body?.roughNotes ?? "").trim();
  if (!roughNotes && !req.body?.newPrescription) {
    return res.status(400).json({ error: "Consultation notes or prescription required" });
  }

  try {
    const result = await aiClinicalCopilot({
      roughNotes,
      currentMedications: req.body?.currentMedications ?? [],
      newPrescription: req.body?.newPrescription ?? "",
      vitals: req.body?.vitals ?? {},
    });
    res.json(result);
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

/** AI Executive Operations Briefing (Admin only) */
router.post("/briefing", requireRole("admin"), async (_req, res) => {
  try {
    const ctx = await loadOperationalContext();
    const stats = buildDeptStats(ctx.metrics, ctx.departments);
    const { stages, insight: bottleneck } = detectBottlenecks(stats);
    const anomalies = detectAnomalies(stats);
    const prediction = forecast(ctx.metrics);
    const gaps = detectCareGaps(ctx.investigations, ctx.followUps);
    const health = hospitalHealth(stats);

    const snapshot = { health, anomalies, bottleneck, prediction, gaps, stages };
    const briefing = await aiExecutiveBriefing(snapshot);
    res.json(briefing);
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

/** AI Patient Record Plain-Language Explainer (All authenticated users) */
router.post("/patient-explain", async (req, res) => {
  try {
    const result = await aiPatientExplainer({
      recordTitle: req.body?.recordTitle ?? "",
      recordSummary: req.body?.recordSummary ?? "",
      recordType: req.body?.recordType ?? "",
      medication: req.body?.medication ?? "",
      vitals: req.body?.vitals,
    });
    res.json(result);
  } catch (err) {
    res.status(err instanceof AiError ? err.status : 500).json({ error: err.message });
  }
});

export default router;

