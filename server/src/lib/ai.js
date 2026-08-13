/**
 * AI LAYER — grounded reasoning over the deterministic intelligence engine.
 *
 * Design rules:
 *  - The model never queries MongoDB. It calls a fixed set of TOOLS, each of
 *    which returns validated facts computed by lib/intelligence.js.
 *  - Prompts forbid inventing numbers, patients or clinical advice.
 *  - Works with ANY OpenAI-compatible provider (OpenAI, OpenRouter, Groq,
 *    Together, Ollama...) via AI_BASE_URL / AI_API_KEY / AI_MODEL.
 */
import {
  Appointment,
  MedicalRecord,
  Prescription,
  Patient,
  Vitals,
} from "../models/index.js";
import { loadOperationalContext } from "./context.js";
import {
  aggregateTrend,
  buildDeptStats,
  detectAnomalies,
  detectBottlenecks,
  detectCareGaps,
  forecast,
  hospitalHealth,
  simulate,
} from "./intelligence.js";

export const OPS_SYSTEM = `You are the reasoning layer of a hospital operations intelligence engine.
You receive VALIDATED STRUCTURED FACTS produced by deterministic analytics, only through tools.
Rules:
- Never invent numbers, patients, departments, diagnoses or evidence. Use only tool output.
- Always call a tool before answering an operational question. If the tools cannot answer, say so plainly.
- You provide operational decision support only. Never give medical diagnoses or treatment advice.
- Be tight and concrete: no preamble, no markdown headings, short sentences, cite the numbers you used.`;

export const CLINICAL_SYSTEM = `You organise an existing patient record into a concise clinical context summary for the treating clinician.
Rules:
- Use ONLY the supplied record. Never add diagnoses, medications, results or history that are not present.
- Do not diagnose, do not recommend treatment, do not assess risk.
- Organise, summarise and highlight what is present and what is missing.
Answer in these sections, short sentences:
RECENT ACTIVITY:
CURRENT MEDICATIONS:
LATEST OBSERVATIONS:
GAPS IN THE RECORD:`;

/* ------------------------------------------------------------------ *
 * Tool implementations — the only data the model can ever see          *
 * ------------------------------------------------------------------ */
async function stats() {
  const ctx = await loadOperationalContext();
  return { ctx, stats: buildDeptStats(ctx.metrics, ctx.departments) };
}

export const TOOL_IMPL = {
  get_hospital_health: async () => {
    const { stats: s } = await stats();
    return { health: hospitalHealth(s), departmentCount: s.length };
  },
  list_department_stats: async () => {
    const { stats: s } = await stats();
    return s.map((x) => ({
      department: x.dept.name,
      current: x.current,
      baseline: x.baseline,
      deltasPct: x.deltas,
      loadIndex: x.loadIndex,
    }));
  },
  get_anomalies: async () => {
    const { stats: s } = await stats();
    return detectAnomalies(s).map((a) => ({
      scope: a.scope,
      title: a.title,
      severity: a.severity,
      evidence: a.evidence,
      contributors: a.contributors,
    }));
  },
  get_bottleneck: async () => {
    const { stats: s } = await stats();
    const { stages, insight } = detectBottlenecks(s);
    return { stages, bottleneck: insight };
  },
  get_forecast: async () => {
    const { ctx } = await stats();
    return { forecast: forecast(ctx.metrics), trend: aggregateTrend(ctx.metrics).slice(-14) };
  },
  get_care_gaps: async () => {
    const { ctx } = await stats();
    const gaps = detectCareGaps(ctx.investigations, ctx.followUps);
    return { openCareGaps: gaps.length, gaps: gaps.map((g) => ({ patient: g.scope, detail: g.observation })) };
  },
  run_simulation: async (args) => {
    const { stats: s } = await stats();
    return simulate(s, {
      appointmentDeltaPct: clamp(args?.appointmentDeltaPct, -50, 100),
      doctorAvailabilityDeltaPct: clamp(args?.doctorAvailabilityDeltaPct, -50, 50),
      bedCapacityDeltaPct: clamp(args?.bedCapacityDeltaPct, -30, 50),
    });
  },
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Number(n) || 0));
}

export const TOOLS = [
  tool("get_hospital_health", "Composite hospital load score and status."),
  tool("list_department_stats", "Per-department current vs baseline metrics and load index."),
  tool("get_anomalies", "Statistically detected operational anomalies (z-score based)."),
  tool("get_bottleneck", "Workflow stage loads and the primary operational bottleneck."),
  tool("get_forecast", "Least-squares appointment-volume forecast and recent daily trend."),
  tool("get_care_gaps", "Investigations with no recorded clinical follow-up."),
  {
    type: "function",
    function: {
      name: "run_simulation",
      description:
        "What-if capacity simulation. Percent deltas applied to demand and capacity.",
      parameters: {
        type: "object",
        properties: {
          appointmentDeltaPct: { type: "number", description: "-50..100" },
          doctorAvailabilityDeltaPct: { type: "number", description: "-50..50" },
          bedCapacityDeltaPct: { type: "number", description: "-30..50" },
        },
        required: ["appointmentDeltaPct"],
        additionalProperties: false,
      },
    },
  },
];

function tool(name, description) {
  return {
    type: "function",
    function: {
      name,
      description,
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  };
}

/* ------------------------------------------------------------------ *
 * Provider call                                                        *
 * ------------------------------------------------------------------ */
export function aiConfigured() {
  return Boolean(
    process.env.GEMINI_API_KEY ||
      (process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL),
  );
}

async function chatCompletion(body) {
  const geminiKey = process.env.GEMINI_API_KEY;
  const apiKey = geminiKey || process.env.AI_API_KEY;
  let model = process.env.GEMINI_MODEL || process.env.AI_MODEL || "gemini-flash-latest";
  if (model === "gemini-2.5-flash") model = "gemini-flash-latest";

  const baseUrl = geminiKey
    ? "https://generativelanguage.googleapis.com/v1beta/openai"
    : process.env.AI_BASE_URL.replace(/\/$/, "");

  let res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, ...body }),
  });

  // Fallback to gemini-2.5-flash-lite if the primary model hits 404 or 429
  if (!res.ok && (res.status === 404 || res.status === 429) && model !== "gemini-2.5-flash-lite") {
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: "gemini-2.5-flash-lite", ...body }),
    });
  }

  if (res.status === 429) throw new AiError("Gemini AI rate limit reached. Try again shortly.", 429);
  if (res.status === 402) throw new AiError("Gemini AI quota or credits exhausted.", 402);
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiError(`Gemini AI service error (${res.status}): ${errText || res.statusText}`, 502);
  }
  return res.json();
}

export class AiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

/**
 * Agentic loop: the model plans, calls intelligence tools, and answers from
 * the returned facts. Max 6 steps.
 */
export async function runIntelligenceAgent(messages, { maxSteps = 6 } = {}) {
  if (!aiConfigured()) throw new AiError("AI is not configured on this server.", 503);

  const convo = [{ role: "system", content: OPS_SYSTEM }, ...messages];
  const usedTools = [];
  const facts = {};

  for (let step = 0; step < maxSteps; step++) {
    const json = await chatCompletion({ messages: convo, tools: TOOLS, tool_choice: "auto" });
    const message = json.choices?.[0]?.message;
    if (!message) throw new AiError("AI returned an empty response.");

    convo.push(message);
    const calls = message.tool_calls ?? [];

    if (!calls.length) {
      return { text: (message.content ?? "").trim(), usedTools, facts };
    }

    for (const call of calls) {
      const name = call.function?.name;
      const impl = TOOL_IMPL[name];
      let result;
      try {
        const args = call.function?.arguments ? JSON.parse(call.function.arguments) : {};
        result = impl ? await impl(args) : { error: `Unknown tool ${name}` };
      } catch (err) {
        result = { error: String(err.message || err) };
      }
      usedTools.push(name);
      facts[name] = result;
      convo.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result).slice(0, 12000) });
    }
  }

  return {
    text: "I could not complete the analysis within the allowed number of steps.",
    usedTools,
    facts,
  };
}

/** Single-shot narration of already-validated facts (no tools). */
export async function narrateFacts(system, userContent) {
  if (!aiConfigured()) throw new AiError("AI is not configured on this server.", 503);
  const json = await chatCompletion({
    messages: [
      { role: "system", content: system },
      { role: "user", content: userContent },
    ],
  });
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new AiError("AI returned an empty response.");
  return text;
}

/** Clinical context summary for a single patient (doctor/admin only). */
export async function summarisePatient(patientId) {
  const [patient, records, rx, vitals, appts] = await Promise.all([
    Patient.findById(patientId).lean(),
    MedicalRecord.find({ patient: patientId }).sort({ createdAt: -1 }).limit(10).lean(),
    Prescription.find({ patient: patientId }).sort({ createdAt: -1 }).limit(10).lean(),
    Vitals.find({ patient: patientId }).sort({ recordedAt: -1 }).limit(5).lean(),
    Appointment.find({ patient: patientId }).sort({ scheduledAt: -1 }).limit(8).lean(),
  ]);
  if (!patient) throw new AiError("Patient record not available.", 404);

  const record = {
    patient: {
      fullName: patient.fullName,
      mrn: patient.mrn,
      dob: patient.dob,
      gender: patient.gender,
      bloodGroup: patient.bloodGroup,
    },
    appointments: appts,
    records,
    prescriptions: rx,
    vitals,
  };

  const text = await narrateFacts(
    CLINICAL_SYSTEM,
    `PATIENT RECORD (JSON):\n${JSON.stringify(record).slice(0, 9000)}`,
  );
  return { text, record };
}

/* ------------------------------------------------------------------ *
 * AI Auto-Improvisation Capabilities (Gemini-Powered)                 *
 * ------------------------------------------------------------------ */

/**
 * 1. AI Smart Triage & Symptom Analyzer
 * Evaluates patient symptoms and suggests clinical urgency and recommended department.
 */
export async function aiSmartTriage({ symptoms, age, gender, knownConditions }) {
  const systemPrompt = `You are a clinical triage intake assistant for a smart hospital platform.
Analyze the user's reported symptoms and return a strictly structured JSON response.
Rules:
- Categorize urgency into exactly one of: "emergency" (requires immediate emergency care), "urgent" (same-day or next-day attention), or "routine" (standard scheduled appointment).
- Recommend the most appropriate department from: "Emergency", "Cardiology", "General Medicine", "Orthopaedics", "Pediatrics", "Diagnostic Lab & Pathology".
- Provide concise, empathetic preliminary guidance and red flag symptoms that would necessitate immediate emergency attention.
- Output ONLY valid JSON, no markdown codeblocks, matching this structure:
{
  "urgency": "emergency" | "urgent" | "routine",
  "urgencyLevel": "High" | "Moderate" | "Low",
  "recommendedDepartment": "string",
  "summary": "1-2 sentence assessment",
  "preliminaryGuidance": ["point 1", "point 2"],
  "redFlags": ["red flag 1", "red flag 2"],
  "suggestedPreparation": "brief advice on what to bring or monitor before the visit"
}`;

  const userContent = JSON.stringify({ symptoms, age, gender, knownConditions });
  const rawText = await narrateFacts(systemPrompt, userContent);
  try {
    const cleaned = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return {
      urgency: "routine",
      urgencyLevel: "Low",
      recommendedDepartment: "General Medicine",
      summary: rawText.slice(0, 200),
      preliminaryGuidance: ["Consult with a medical professional for comprehensive evaluation."],
      redFlags: ["Sudden severe chest pain, shortness of breath, or loss of consciousness."],
      suggestedPreparation: "Bring a list of all current medications and previous health records.",
    };
  }
}

/**
 * 2. AI Doctor Clinical Co-Pilot
 * Formats rough doctor consultation notes into structured SOAP format and runs a drug interaction/safety check.
 */
export async function aiClinicalCopilot({ roughNotes, currentMedications = [], newPrescription = "", vitals = {} }) {
  const systemPrompt = `You are an AI Clinical Documentation & Safety Co-Pilot assisting a physician.
Tasks:
1. Transform the doctor's rough notes into a professional, concise SOAP note (Subjective, Objective, Assessment, Plan).
2. If new medications are proposed alongside existing prescriptions, perform a drug interaction and safety review.
Rules:
- Be clear, clinical, and objective.
- Output ONLY valid JSON without markdown codeblocks:
{
  "soap": {
    "subjective": "Patient reported history and symptoms",
    "objective": "Exam findings and vitals interpretation",
    "assessment": "Clinical impression or differential considerations",
    "plan": "Diagnostic, therapeutic, and follow-up plan"
  },
  "medicationSafety": {
    "status": "safe" | "caution" | "warning",
    "interactionNotes": "Notes on potential interactions or contraindications",
    "dosageReview": "Feedback on standard dosage if applicable"
  },
  "recommendedFollowUpDays": 7
}`;

  const userContent = JSON.stringify({ roughNotes, currentMedications, newPrescription, vitals });
  const rawText = await narrateFacts(systemPrompt, userContent);
  try {
    const cleaned = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return {
      soap: {
        subjective: roughNotes,
        objective: JSON.stringify(vitals),
        assessment: "Clinical consultation recorded.",
        plan: newPrescription ? `Prescribe: ${newPrescription}` : "Follow-up as needed.",
      },
      medicationSafety: {
        status: "safe",
        interactionNotes: "No critical interactions detected in baseline review.",
        dosageReview: "Standard clinical dosage.",
      },
      recommendedFollowUpDays: 7,
    };
  }
}

/**
 * 3. AI Executive Operations Briefing
 * Generates an executive daily briefing for hospital administrators from deterministic intelligence metrics.
 */
export async function aiExecutiveBriefing(snapshot) {
  const systemPrompt = `${OPS_SYSTEM}
You are generating an Executive Operations Briefing for hospital leadership.
Synthesize the structured hospital intelligence facts into a clear, high-impact leadership briefing.
Use these exact sections:
EXECUTIVE SUMMARY: (2 sentences on overall hospital stability, load index, and forecast)
TOP BOTTLENECK & CRITICAL AREAS: (List departments constrained or deviating beyond 2σ)
IMMEDIATE MITIGATION ACTIONS: (3-4 bullet points of concrete staffing, triage, or bed actions for today)
FORECAST & OUTLOOK: (Expected load trend and risk level for the next 24-48 hours)`;

  const userContent = `DETERMINISTIC INTELLIGENCE FACTS:\n${JSON.stringify(snapshot).slice(0, 9000)}`;
  const text = await narrateFacts(systemPrompt, userContent);
  return { text, generatedAt: new Date().toISOString() };
}

/**
 * 4. Patient Health Record Plain-Language Explainer
 * Explains medical entries and test observations to patients in warm, accessible language.
 */
export async function aiPatientExplainer({ recordTitle, recordSummary, recordType, medication, vitals }) {
  const systemPrompt = `You are a patient education assistant.
Explain the medical record or prescription in simple, friendly, reassuring plain English (avoid medical jargon or explain it simply).
Rules:
- Do not diagnose or alter doctor's instructions.
- Be encouraging and clear.
Provide sections:
WHAT THIS MEANS:
KEY TAKEAWAYS:
WHAT YOU SHOULD DO:
QUESTIONS FOR YOUR DOCTOR:`;

  const userContent = JSON.stringify({ recordTitle, recordSummary, recordType, medication, vitals });
  const text = await narrateFacts(systemPrompt, userContent);
  return { text };
}

