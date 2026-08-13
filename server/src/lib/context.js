/**
 * Loads the controlled operational context the intelligence engine runs on.
 * This is the ONLY database surface the AI layer can reach — it never gets
 * raw query access.
 */
import { Department, MedicalRecord, OperationalMetric, Patient } from "../models/index.js";

export async function loadOperationalContext({ days = 80 } = {}) {
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

  const [metrics, departments, records] = await Promise.all([
    OperationalMetric.find({ metricDate: { $gte: since } }).lean(),
    Department.find().lean(),
    MedicalRecord.find().sort({ createdAt: -1 }).limit(200).populate("patient", "fullName").lean(),
  ]);

  const followUps = new Map();
  const investigations = [];

  for (const r of records) {
    const patientId = String(r.patient?._id ?? r.patient);
    if (r.recordType === "investigation") {
      investigations.push({
        patientId,
        patientName: r.patient?.fullName ?? "Unknown patient",
        recordType: r.recordType,
        title: r.title,
        createdAt: r.createdAt,
      });
    } else {
      followUps.set(patientId, [...(followUps.get(patientId) ?? []), r.createdAt]);
    }
  }

  return { metrics, departments, investigations, followUps };
}

export async function patientDirectory(limit = 50) {
  return Patient.find().sort({ fullName: 1 }).limit(limit).lean();
}
