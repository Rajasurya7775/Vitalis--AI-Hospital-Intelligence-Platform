import mongoose from "mongoose";

const { Schema, model, models } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name });

/* ------------------------------------------------------------------ *
 * Identity                                                            *
 * ------------------------------------------------------------------ */
const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true },
    role: { type: String, enum: ["admin", "doctor", "patient"], required: true },
    title: String,
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ *
 * Hospital entities                                                   *
 * ------------------------------------------------------------------ */
const departmentSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    dailyCapacity: { type: Number, default: 60 },
  },
  { timestamps: true },
);

const doctorSchema = new Schema(
  {
    user: ref("User"),
    fullName: { type: String, required: true },
    specialty: String,
    department: ref("Department"),
    consultationMinutes: { type: Number, default: 15 },
  },
  { timestamps: true },
);

const patientSchema = new Schema(
  {
    user: ref("User"),
    mrn: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    dob: Date,
    gender: { type: String, enum: ["male", "female", "other"] },
    bloodGroup: String,
    phone: String,
  },
  { timestamps: true },
);

const bedSchema = new Schema(
  {
    bedNumber: { type: String, required: true },
    room: String,
    ward: { type: String, required: true },
    department: ref("Department"),
    status: { type: String, enum: ["available", "occupied", "cleaning"], default: "available" },
    patient: ref("Patient"),
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ *
 * Clinical workflow                                                   *
 * ------------------------------------------------------------------ */
const appointmentSchema = new Schema(
  {
    patient: { ...ref("Patient"), required: true },
    doctor: ref("Doctor"),
    department: ref("Department"),
    scheduledAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["scheduled", "checked_in", "in_progress", "completed", "cancelled", "no_show"],
      default: "scheduled",
    },
    reason: String,
    waitMinutes: Number,
  },
  { timestamps: true },
);

const medicalRecordSchema = new Schema(
  {
    patient: { ...ref("Patient"), required: true },
    doctor: ref("Doctor"),
    recordType: {
      type: String,
      enum: ["consultation", "investigation", "follow_up", "admission", "discharge"],
      required: true,
    },
    title: { type: String, required: true },
    summary: String,
  },
  { timestamps: true },
);

const prescriptionSchema = new Schema(
  {
    patient: { ...ref("Patient"), required: true },
    doctor: ref("Doctor"),
    medication: { type: String, required: true },
    dosage: String,
    frequency: String,
    duration: String,
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const vitalsSchema = new Schema(
  {
    patient: { ...ref("Patient"), required: true },
    recordedBy: ref("User"),
    temperatureC: Number,
    heartRate: Number,
    systolic: Number,
    diastolic: Number,
    spo2: Number,
    respiratoryRate: Number,
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

/* ------------------------------------------------------------------ *
 * Analytics — one row per department per day                          *
 * ------------------------------------------------------------------ */
const operationalMetricSchema = new Schema(
  {
    metricDate: { type: String, required: true }, // YYYY-MM-DD
    department: { ...ref("Department"), required: true },
    appointmentsCount: { type: Number, default: 0 },
    cancellations: { type: Number, default: 0 },
    avgWaitMinutes: { type: Number, default: 0 },
    bedOccupancyPct: { type: Number, default: 0 },
    doctorUtilizationPct: { type: Number, default: 0 },
  },
  { timestamps: true },
);
operationalMetricSchema.index({ metricDate: 1, department: 1 }, { unique: true });

/* ------------------------------------------------------------------ *
 * Chat (AI layer conversation memory)                                 *
 * ------------------------------------------------------------------ */
const chatMessageSchema = new Schema(
  {
    user: { ...ref("User"), required: true },
    conversationId: { type: String, required: true, index: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, default: "" },
    facts: Schema.Types.Mixed, // grounded facts used for this answer
  },
  { timestamps: true },
);

export const User = models.User || model("User", userSchema);
export const Department = models.Department || model("Department", departmentSchema);
export const Doctor = models.Doctor || model("Doctor", doctorSchema);
export const Patient = models.Patient || model("Patient", patientSchema);
export const Bed = models.Bed || model("Bed", bedSchema);
export const Appointment = models.Appointment || model("Appointment", appointmentSchema);
export const MedicalRecord = models.MedicalRecord || model("MedicalRecord", medicalRecordSchema);
export const Prescription = models.Prescription || model("Prescription", prescriptionSchema);
export const Vitals = models.Vitals || model("Vitals", vitalsSchema);
export const OperationalMetric =
  models.OperationalMetric || model("OperationalMetric", operationalMetricSchema);
export const ChatMessage = models.ChatMessage || model("ChatMessage", chatMessageSchema);
