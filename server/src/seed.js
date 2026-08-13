
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { connectDB } from "./db.js";
import {
  Appointment,
  Bed,
  ChatMessage,
  Department,
  Doctor,
  MedicalRecord,
  OperationalMetric,
  Patient,
  Prescription,
  User,
  Vitals,
} from "./models/index.js";

const DEMO_PASSWORD = "Vitalis!2026";

const rnd = (min, max) => Math.random() * (max - min) + min;
const int = (min, max) => Math.round(rnd(min, max));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dayStr = (offset) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);

const DEPARTMENTS = [
  { name: "Emergency", code: "EMR", dailyCapacity: 90, wait: 34, occ: 78, util: 82, vol: 74 },
  { name: "General Medicine", code: "GEN", dailyCapacity: 80, wait: 22, occ: 64, util: 71, vol: 62 },
  { name: "Cardiology", code: "CAR", dailyCapacity: 45, wait: 26, occ: 61, util: 74, vol: 34 },
  { name: "Orthopaedics", code: "ORT", dailyCapacity: 40, wait: 24, occ: 55, util: 66, vol: 28 },
  { name: "Paediatrics", code: "PED", dailyCapacity: 50, wait: 19, occ: 52, util: 63, vol: 36 },
  { name: "Diagnostics & Lab", code: "LAB", dailyCapacity: 120, wait: 15, occ: 30, util: 58, vol: 96 },
];

const DOCTORS = [
  ["Dr. Lakshmi Narayanan", "Internal Medicine", "GEN"],
  ["Dr. Karthik Subramaniam", "Emergency Medicine", "EMR"],
  ["Dr. Priya Venkatesh", "Cardiology", "CAR"],
  ["Dr. Arjun Rajendran", "Orthopaedic Surgery", "ORT"],
  ["Dr. Divya Shanmugam", "Paediatrics", "PED"],
  ["Dr. Senthil Kumar", "Radiology", "LAB"],
  ["Dr. Meena Ramachandran", "Internal Medicine", "GEN"],
  ["Dr. Vijay Anand", "Cardiology", "CAR"],
];

const PATIENT_NAMES = [
  "Aravind Murugan", "Kavitha Rajan", "Suresh Kumar", "Deepa Sundaram", "Karthikeyan Pillai",
  "Priyanka Iyer", "Manoj Chandrasekaran", "Lakshmi Balasubramanian", "Ramesh Gopal", "Anitha Krishnan",
  "Vignesh Raman", "Saranya Elango", "Prakash Natarajan", "Meenakshi Sivakumar", "Dinesh Babu",
  "Swetha Ravichandran", "Gokul Anandan", "Bhavani Sekar", "Rajesh Muthu", "Divya Ganesan",
  "Naveen Selvam", "Sangeetha Perumal", "Vishal Durairaj", "Padma Venkataraman", "Ashwin Kannan",
  "Nithya Mahalingam", "Sathish Kumar", "Revathi Subbaraman", "Harish Vaidyanathan", "Preethi Manickam",
];

const REASONS = [
  "Chest discomfort on exertion", "Persistent cough", "Follow-up review",
  "Post-operative check", "Abdominal pain", "Fever and fatigue",
  "Blood pressure review", "Joint pain assessment", "Routine check-up",
  "Medication review",
];

const MEDS = [
  ["Amoxicillin", "500 mg", "Three times daily", "7 days"],
  ["Metformin", "850 mg", "Twice daily", "Ongoing"],
  ["Atorvastatin", "20 mg", "Once at night", "Ongoing"],
  ["Salbutamol inhaler", "2 puffs", "As required", "Ongoing"],
  ["Paracetamol", "1 g", "Every 6 hours", "5 days"],
  ["Ramipril", "5 mg", "Once daily", "Ongoing"],
];

async function seed() {
  await connectDB();
  console.log("[seed] clearing collections…");
  await Promise.all(
    [
      User, Department, Doctor, Patient, Bed,
      Appointment, MedicalRecord, Prescription, Vitals,
      OperationalMetric, ChatMessage,
    ].map(async (m) => {
      await m.deleteMany({});
      await m.collection.dropIndexes().catch(() => {});
    }),
  );

  /* ------------------------------ departments ------------------------- */
  const departments = await Department.insertMany(
    DEPARTMENTS.map((d) => ({ name: d.name, code: d.code, dailyCapacity: d.dailyCapacity })),
  );
  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

  /* ------------------------------ staff & patients -------------------- */
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const doctors = await Doctor.insertMany(
    DOCTORS.map(([fullName, specialty, code]) => ({
      fullName,
      specialty,
      department: deptByCode[code]._id,
      consultationMinutes: int(10, 25),
    })),
  );
  const patients = await Patient.insertMany(
    PATIENT_NAMES.map((fullName, i) => ({
      fullName,
      mrn: `MRN-${10240 + i}`,
      dob: new Date(Date.UTC(int(1945, 2018), int(0, 11), int(1, 28))),
      gender: pick(["male", "female", "other"]),
      bloodGroup: pick(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]),
      phone: `+91 ${pick(["6", "7", "8", "9"])}${int(100000000, 999999999)}`,
    })),
  );

  /* ------------------------------ demo accounts ----------------------- */
  const demo = [
    ["admin@hospital.demo", "Kalaivani Rangaswamy", "admin", "Chief Operating Officer"],
    ["doctor@hospital.demo", "Dr. Lakshmi Narayanan", "doctor", "Internal Medicine · General Medicine"],
    ["patient@hospital.demo", "Aravind Murugan", "patient", "MRN-10240"],
  ];
  for (const [email, fullName, role, title] of demo) {
    const user = await User.create({ email, fullName, role, title, passwordHash: hash });
    if (role === "doctor") await Doctor.updateOne({ fullName }, { user: user._id });
    if (role === "patient") await Patient.updateOne({ fullName }, { user: user._id });
  }

  /* ------------------------------ beds -------------------------------- */
  const beds = [];
  const wards = [
    ["Acute Ward A", "EMR", 12],
    ["Medical Ward B", "GEN", 16],
    ["Cardiac Unit", "CAR", 10],
    ["Orthopaedic Ward", "ORT", 8],
    ["Paediatric Ward", "PED", 10],
  ];
  let patientCursor = 0;
  for (const [ward, code, count] of wards) {
    for (let i = 1; i <= count; i++) {
      const occupied = Math.random() < 0.62;
      beds.push({
        bedNumber: `${code}-${String(i).padStart(2, "0")}`,
        room: `R${int(1, 9)}0${i % 10}`,
        ward,
        department: deptByCode[code]._id,
        status: occupied ? "occupied" : Math.random() < 0.15 ? "cleaning" : "available",
        patient: occupied ? patients[patientCursor++ % patients.length]._id : null,
      });
    }
  }
  await Bed.insertMany(beds);

  /* ------------------------------ appointments ------------------------ */
  const appointments = [];
  for (let day = 60; day >= -7; day--) {
    const perDay = day < 0 ? int(4, 9) : int(8, 16);
    for (let i = 0; i < perDay; i++) {
      const doctor = pick(doctors);
      const when = new Date(Date.now() - day * 864e5);
      when.setHours(int(8, 18), pick([0, 15, 30, 45]), 0, 0);
      appointments.push({
        patient: pick(patients)._id,
        doctor: doctor._id,
        department: doctor.department,
        scheduledAt: when,
        reason: pick(REASONS),
        waitMinutes: int(5, 60),
        status:
          day < 0
            ? "scheduled"
            : pick(["completed", "completed", "completed", "cancelled", "no_show"]),
      });
    }
  }
  await Appointment.insertMany(appointments);

  /* ------------------------------ clinical records -------------------- */
  const records = [];
  const prescriptions = [];
  const vitals = [];

  for (const patient of patients) {
    const doctor = pick(doctors);
    const visits = int(1, 4);
    for (let v = 0; v < visits; v++) {
      const ago = int(2, 55);
      records.push({
        patient: patient._id,
        doctor: doctor._id,
        recordType: "consultation",
        title: pick(REASONS),
        summary: "Clinical consultation recorded. History taken, examination performed.",
        createdAt: new Date(Date.now() - ago * 864e5),
      });
      if (Math.random() < 0.55) {
        records.push({
          patient: patient._id,
          doctor: doctor._id,
          recordType: "investigation",
          title: pick(["Full blood count", "Chest X-ray", "ECG", "HbA1c panel", "Urinalysis"]),
          summary: "Investigation ordered and result filed.",
          createdAt: new Date(Date.now() - (ago - 1) * 864e5),
        });
        // Most investigations get a follow-up; some deliberately do not (care gaps).
        if (Math.random() < 0.7) {
          records.push({
            patient: patient._id,
            doctor: doctor._id,
            recordType: "follow_up",
            title: "Result reviewed with patient",
            summary: "Investigation result discussed; plan agreed.",
            createdAt: new Date(Date.now() - (ago - 2) * 864e5),
          });
        }
      }
    }

    if (Math.random() < 0.7) {
      const [medication, dosage, frequency, duration] = pick(MEDS);
      prescriptions.push({
        patient: patient._id,
        doctor: doctor._id,
        medication,
        dosage,
        frequency,
        duration,
        active: true,
      });
    }

    for (let v = 0; v < int(1, 4); v++) {
      vitals.push({
        patient: patient._id,
        temperatureC: Number(rnd(36.1, 38.4).toFixed(1)),
        heartRate: int(58, 108),
        systolic: int(105, 158),
        diastolic: int(65, 96),
        spo2: int(93, 100),
        respiratoryRate: int(12, 22),
        recordedAt: new Date(Date.now() - int(0, 20) * 864e5),
      });
    }
  }
  await MedicalRecord.insertMany(records);
  await Prescription.insertMany(prescriptions);
  await Vitals.insertMany(vitals);

  /* ------------------------------ operational metrics ----------------- */
  // 80 days of history. Planted signals in the last 5 days.
  const metrics = [];
  for (let day = 79; day >= 0; day--) {
    const date = dayStr(day);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const weekendFactor = weekday === 0 || weekday === 6 ? 0.72 : 1;
    const recent = day < 5;

    for (const d of DEPARTMENTS) {
      // Cardiology: steady upward trend across the window (forecast signal).
      const trend = d.code === "CAR" ? (79 - day) * 0.12 : 0;
      // Emergency: waiting-time and utilisation spike in the last 5 days.
      const spike = recent && d.code === "EMR" ? 1 : 0;

      const appointments = Math.max(
        0,
        Math.round((d.vol + trend) * weekendFactor * rnd(0.88, 1.12) + spike * 9),
      );

      metrics.push({
        metricDate: date,
        department: deptByCode[d.code]._id,
        appointmentsCount: appointments,
        cancellations: int(0, Math.max(1, Math.round(appointments * (spike ? 0.09 : 0.05)))),
        avgWaitMinutes: Number((d.wait * rnd(0.9, 1.1) + spike * 21).toFixed(1)),
        bedOccupancyPct: Number(
          Math.min(99, d.occ * rnd(0.93, 1.07) + spike * 11).toFixed(1),
        ),
        doctorUtilizationPct: Number(
          Math.min(99, d.util * rnd(0.94, 1.06) + spike * 12).toFixed(1),
        ),
      });
    }
  }
  await OperationalMetric.insertMany(metrics);

  console.log(`[seed] departments: ${departments.length}`);
  console.log(`[seed] doctors: ${doctors.length}, patients: ${patients.length}`);
  console.log(`[seed] beds: ${beds.length}, appointments: ${appointments.length}`);
  console.log(`[seed] records: ${records.length}, prescriptions: ${prescriptions.length}, vitals: ${vitals.length}`);
  console.log(`[seed] operational metrics: ${metrics.length} (80 days x ${DEPARTMENTS.length} departments)`);
  console.log(`[seed] demo login password for all roles: ${DEMO_PASSWORD}`);

  await mongoose.connection.close();
}

seed().catch(async (err) => {
  console.error("[seed] failed:", err);
  await mongoose.connection.close().catch(() => {});
  process.exit(1);
});