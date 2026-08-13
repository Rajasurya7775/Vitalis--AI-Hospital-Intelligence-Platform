import express from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User, Patient, Doctor, Department } from "../models/index.js";
import { requireAuth, signToken } from "../middleware/auth.js";

const router = express.Router();

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/** Sign-up creates accounts. Auto-links Patient or Doctor profiles. */
router.post("/signup", async (req, res) => {
  const parsed = credentials
    .extend({
      fullName: z.string().min(2),
      role: z.enum(["patient", "doctor", "admin"]).default("patient"),
      title: z.string().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid sign-up details" });

  const { email, password, fullName, role, title } = parsed.data;
  if (await User.findOne({ email: email.toLowerCase() }))
    return res.status(409).json({ error: "An account with that email already exists" });

  const user = await User.create({
    email: email.toLowerCase(),
    fullName,
    role,
    title: title || (role === "admin" ? "Hospital Administrator" : role === "doctor" ? "Consulting Physician" : undefined),
    passwordHash: await bcrypt.hash(password, 10),
  });

  if (role === "patient") {
    const count = await Patient.countDocuments();
    await Patient.create({ user: user._id, fullName, mrn: `MRN-${20000 + count}` });
  } else if (role === "doctor") {
    const defaultDept = await Department.findOne().sort({ createdAt: 1 });
    await Doctor.create({
      user: user._id,
      fullName: fullName.startsWith("Dr.") ? fullName : `Dr. ${fullName}`,
      specialty: "General Medicine",
      department: defaultDept?._id,
      consultationMinutes: 15,
    });
  }

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid credentials" });

  const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash)))
    return res.status(401).json({ error: "Email or password is incorrect" });

  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id).lean();
  if (!user) return res.status(404).json({ error: "Account not found" });

  const linked =
    user.role === "patient" ? await Patient.findOne({ user: user._id }).lean() : null;

  res.json({ user: publicUser(user), patient: linked });
});

function publicUser(u) {
  return { id: String(u._id), email: u.email, fullName: u.fullName, role: u.role, title: u.title };
}

export default router;
