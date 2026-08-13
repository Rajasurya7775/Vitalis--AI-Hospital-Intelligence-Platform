import express from "express";
import { z } from "zod";
import {
  Appointment,
  Bed,
  Department,
  Doctor,
  MedicalRecord,
  Patient,
  Prescription,
  Vitals,
} from "../models/index.js";
import { requireAuth, requireRole, requireStaff } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

/** Patients may only ever read their own record. */
async function scopeToCaller(req) {
  if (req.user.role !== "patient") return null;
  const p = await Patient.findOne({ user: req.user.id }).lean();
  return p ? String(p._id) : "__none__";
}

/* ---------------------------------- Reference data & Locations ---------- */
router.get("/departments", async (_req, res) => res.json(await Department.find().sort({ name: 1 }).lean()));

const departmentSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(10).toUpperCase(),
  dailyCapacity: z.number().min(1).max(1000).default(60),
});

/** Create Department / Location (admin only) */
router.post("/departments", requireRole("admin"), async (req, res) => {
  const parsed = departmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid department details" });

  const existing = await Department.findOne({ code: parsed.data.code });
  if (existing) return res.status(409).json({ error: `Department code ${parsed.data.code} already exists` });

  const created = await Department.create(parsed.data);
  res.status(201).json(created);
});

/** Update Department / Location (admin only) */
router.patch("/departments/:id", requireRole("admin"), async (req, res) => {
  const parsed = departmentSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid department update data" });

  if (parsed.data.code) {
    const existing = await Department.findOne({ code: parsed.data.code, _id: { $ne: req.params.id } });
    if (existing) return res.status(409).json({ error: `Department code ${parsed.data.code} is already in use` });
  }

  const updated = await Department.findByIdAndUpdate(req.params.id, parsed.data, { new: true }).lean();
  if (!updated) return res.status(404).json({ error: "Department not found" });
  res.json(updated);
});

/** Delete Department / Location (admin only with dependency protection) */
router.delete("/departments/:id", requireRole("admin"), async (req, res) => {
  const [docCount, bedCount] = await Promise.all([
    Doctor.countDocuments({ department: req.params.id }),
    Bed.countDocuments({ department: req.params.id }),
  ]);

  if (docCount > 0 || bedCount > 0) {
    return res.status(400).json({
      error: `Cannot delete department: ${docCount} doctor(s) and ${bedCount} bed(s) are currently assigned. Please reassign or remove them first.`,
    });
  }

  const deleted = await Department.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Department not found" });
  res.json({ message: "Department deleted successfully", id: req.params.id });
});

/* ---------------------------------- Staff & Doctors ------------------- */
router.get("/staff", requireStaff, async (_req, res) => {
  const doctors = await Doctor.find().populate("department", "name code").sort({ fullName: 1 }).lean();
  res.json({ doctors });
});

/** Booking directory — any signed-in user may list clinicians. */
router.get("/doctors", async (_req, res) => {
  const doctors = await Doctor.find()
    .select("fullName specialty department consultationMinutes")
    .populate("department", "name code")
    .sort({ fullName: 1 })
    .lean();
  res.json(doctors);
});

const doctorSchema = z.object({
  fullName: z.string().min(2).max(100),
  specialty: z.string().min(2).max(100).default("General Medicine"),
  department: z.string(),
  consultationMinutes: z.number().min(5).max(120).default(15),
});

/** Register / Add Doctor (admin only) */
router.post("/doctors", requireRole("admin"), async (req, res) => {
  const parsed = doctorSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid doctor details" });

  const dept = await Department.findById(parsed.data.department);
  if (!dept) return res.status(400).json({ error: "Selected department does not exist" });

  const created = await Doctor.create({
    fullName: parsed.data.fullName.startsWith("Dr.") ? parsed.data.fullName : `Dr. ${parsed.data.fullName}`,
    specialty: parsed.data.specialty,
    department: parsed.data.department,
    consultationMinutes: parsed.data.consultationMinutes,
  });

  const populated = await Doctor.findById(created._id).populate("department", "name code").lean();
  res.status(201).json(populated);
});

/** Update Doctor (admin only) */
router.patch("/doctors/:id", requireRole("admin"), async (req, res) => {
  const parsed = doctorSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid doctor update data" });

  if (parsed.data.department) {
    const dept = await Department.findById(parsed.data.department);
    if (!dept) return res.status(400).json({ error: "Selected department does not exist" });
  }

  const updated = await Doctor.findByIdAndUpdate(req.params.id, parsed.data, { new: true })
    .populate("department", "name code")
    .lean();
  if (!updated) return res.status(404).json({ error: "Doctor not found" });
  res.json(updated);
});

/** Delete Doctor (admin only with scheduled appointment protection) */
router.delete("/doctors/:id", requireRole("admin"), async (req, res) => {
  const scheduledCount = await Appointment.countDocuments({
    doctor: req.params.id,
    status: "scheduled",
  });

  if (scheduledCount > 0) {
    return res.status(400).json({
      error: `Cannot delete doctor: ${scheduledCount} active scheduled appointment(s) exist. Please reassign or cancel them first.`,
    });
  }

  const deleted = await Doctor.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Doctor not found" });
  res.json({ message: "Doctor removed successfully", id: req.params.id });
});

/* ---------------------------------- Patients --------------------------- */
router.get("/patients", requireStaff, async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const filter = q
    ? { $or: [{ fullName: new RegExp(q, "i") }, { mrn: new RegExp(q, "i") }] }
    : {};
  res.json(await Patient.find(filter).sort({ fullName: 1 }).limit(100).lean());
});

const patientInputSchema = z.object({
  fullName: z.string().min(2).max(100),
  dob: z.string().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  bloodGroup: z.string().optional(),
  phone: z.string().optional(),
});

/** Direct patient registration by staff/admin */
router.post("/patients", requireStaff, async (req, res) => {
  const parsed = patientInputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid patient details" });

  const count = await Patient.countDocuments();
  const mrn = `MRN-${25000 + count}`;

  const created = await Patient.create({
    fullName: parsed.data.fullName,
    mrn,
    dob: parsed.data.dob ? new Date(parsed.data.dob) : undefined,
    gender: parsed.data.gender,
    bloodGroup: parsed.data.bloodGroup,
    phone: parsed.data.phone,
  });

  res.status(201).json(created);
});

/** Update patient details */
router.patch("/patients/:id", requireStaff, async (req, res) => {
  const parsed = patientInputSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid patient update data" });

  const updateData = { ...parsed.data };
  if (updateData.dob) updateData.dob = new Date(updateData.dob);

  const updated = await Patient.findByIdAndUpdate(req.params.id, updateData, { new: true }).lean();
  if (!updated) return res.status(404).json({ error: "Patient not found" });
  res.json(updated);
});

router.get("/patients/:id", async (req, res) => {
  const scoped = await scopeToCaller(req);
  if (scoped && scoped !== req.params.id)
    return res.status(403).json({ error: "You can only view your own record" });

  const [patient, records, prescriptions, vitals, appointments] = await Promise.all([
    Patient.findById(req.params.id).lean(),
    MedicalRecord.find({ patient: req.params.id }).sort({ createdAt: -1 }).limit(30).lean(),
    Prescription.find({ patient: req.params.id }).sort({ createdAt: -1 }).limit(30).lean(),
    Vitals.find({ patient: req.params.id }).sort({ recordedAt: -1 }).limit(20).lean(),
    Appointment.find({ patient: req.params.id })
      .sort({ scheduledAt: -1 })
      .populate("doctor", "fullName specialty")
      .lean(),
  ]);
  if (!patient) return res.status(404).json({ error: "Patient not found" });
  res.json({ patient, records, prescriptions, vitals, appointments });
});

/* ---------------------------------- Appointments ----------------------- */
router.get("/appointments", async (req, res) => {
  const scoped = await scopeToCaller(req);
  const filter = scoped ? { patient: scoped } : {};
  res.json(
    await Appointment.find(filter)
      .sort({ scheduledAt: -1 })
      .limit(200)
      .populate("patient", "fullName mrn")
      .populate("doctor", "fullName specialty")
      .populate("department", "name code")
      .lean(),
  );
});

const appointmentInput = z.object({
  patient: z.string().optional(),
  doctor: z.string().optional(),
  department: z.string().optional(),
  scheduledAt: z.string(),
  reason: z.string().max(400).optional(),
});

router.post("/appointments", async (req, res) => {
  const parsed = appointmentInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid appointment details" });

  const scoped = await scopeToCaller(req);
  const patient = scoped ?? parsed.data.patient;
  if (!patient) return res.status(400).json({ error: "A patient is required" });

  const created = await Appointment.create({ ...parsed.data, patient, status: "scheduled" });
  res.status(201).json(created);
});

router.patch("/appointments/:id", requireStaff, async (req, res) => {
  const status = z
    .enum(["scheduled", "checked_in", "in_progress", "completed", "cancelled", "no_show"])
    .safeParse(req.body.status);
  if (!status.success) return res.status(400).json({ error: "Invalid status" });

  const updated = await Appointment.findByIdAndUpdate(
    req.params.id,
    { status: status.data },
    { new: true },
  ).lean();
  if (!updated) return res.status(404).json({ error: "Appointment not found" });
  res.json(updated);
});

/* ---------------------------------- Clinical writes -------------------- */
router.post("/records", requireRole("doctor", "admin"), async (req, res) => {
  const parsed = z
    .object({
      patient: z.string(),
      recordType: z.enum(["consultation", "investigation", "follow_up", "admission", "discharge"]),
      title: z.string().min(2).max(200),
      summary: z.string().max(4000).optional(),
      doctor: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid clinical record" });
  res.status(201).json(await MedicalRecord.create(parsed.data));
});

router.post("/prescriptions", requireRole("doctor", "admin"), async (req, res) => {
  const parsed = z
    .object({
      patient: z.string(),
      doctor: z.string().optional(),
      medication: z.string().min(2),
      dosage: z.string().optional(),
      frequency: z.string().optional(),
      duration: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid prescription" });
  res.status(201).json(await Prescription.create(parsed.data));
});

router.post("/vitals", requireRole("doctor", "admin"), async (req, res) => {
  const parsed = z
    .object({
      patient: z.string(),
      temperatureC: z.number().min(25).max(45).optional(),
      heartRate: z.number().min(20).max(250).optional(),
      systolic: z.number().min(50).max(260).optional(),
      diastolic: z.number().min(30).max(180).optional(),
      spo2: z.number().min(50).max(100).optional(),
      respiratoryRate: z.number().min(4).max(70).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid vitals" });
  res.status(201).json(
    await Vitals.create({ ...parsed.data, recordedBy: req.user.id, recordedAt: new Date() }),
  );
});

/* ---------------------------------- Beds & Wards ----------------------- */
router.get("/beds", requireStaff, async (_req, res) => {
  res.json(
    await Bed.find()
      .sort({ ward: 1, bedNumber: 1 })
      .populate("patient", "fullName mrn")
      .populate("department", "name code")
      .lean(),
  );
});

const bedCreateSchema = z.object({
  bedNumber: z.string().min(1).max(20),
  room: z.string().min(1).max(20),
  ward: z.string().min(1).max(50),
  department: z.string().optional(),
  status: z.enum(["available", "occupied", "cleaning"]).default("available"),
  patient: z.string().nullable().optional(),
});

/** Add Bed to Ward (admin/staff) */
router.post("/beds", requireStaff, async (req, res) => {
  const parsed = bedCreateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid bed information" });

  const existing = await Bed.findOne({ ward: parsed.data.ward, bedNumber: parsed.data.bedNumber });
  if (existing) {
    return res.status(409).json({ error: `Bed ${parsed.data.bedNumber} already exists in ${parsed.data.ward}` });
  }

  const created = await Bed.create(parsed.data);
  const populated = await Bed.findById(created._id)
    .populate("patient", "fullName mrn")
    .populate("department", "name code")
    .lean();
  res.status(201).json(populated);
});

/** Update Bed status or patient assignment */
router.patch("/beds/:id", requireStaff, async (req, res) => {
  const parsed = z
    .object({
      status: z.enum(["available", "occupied", "cleaning"]).optional(),
      patient: z.string().nullable().optional(),
      room: z.string().optional(),
      ward: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid bed update" });

  const updated = await Bed.findByIdAndUpdate(req.params.id, parsed.data, { new: true })
    .populate("patient", "fullName mrn")
    .populate("department", "name code")
    .lean();
  if (!updated) return res.status(404).json({ error: "Bed not found" });
  res.json(updated);
});

/** Delete Bed (admin only with occupied check) */
router.delete("/beds/:id", requireRole("admin"), async (req, res) => {
  const bed = await Bed.findById(req.params.id);
  if (!bed) return res.status(404).json({ error: "Bed not found" });

  if (bed.status === "occupied" && bed.patient) {
    return res.status(400).json({
      error: "Cannot delete an occupied bed. Please discharge or reassign the patient first.",
    });
  }

  await Bed.findByIdAndDelete(req.params.id);
  res.json({ message: "Bed deleted successfully", id: req.params.id });
});

export default router;
