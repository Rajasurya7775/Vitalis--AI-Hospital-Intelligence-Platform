/**
 * MongoDB API client.
 *
 * The whole frontend talks to the Express + MongoDB backend in `server/`.
 * Configure the base URL with VITE_API_URL (see .env.example).
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { DeptStat, Insight, Simulation, Stage } from "@/lib/engine-types";

const isProd = import.meta.env.PROD;
export const API_URL =
  (import.meta.env["VITE_API_URL"] as string | undefined)?.replace(/\/$/, "") ??
  (isProd ? "" : "http://localhost:4000");

const TOKEN_KEY = "shi.token";

export type Role = "admin" | "doctor" | "patient";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  title?: string | undefined;
};

/* ------------------------------------------------------------------ *
 * Token storage (browser only)                                        *
 * ------------------------------------------------------------------ */
const listeners = new Set<() => void>();

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
  listeners.forEach((fn) => fn());
}

export function onTokenChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ------------------------------------------------------------------ *
 * Fetch wrapper                                                       *
 * ------------------------------------------------------------------ */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}/api${path}`, {
    method: options.method ?? "GET",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) };
    }
  }

  if (!res.ok) {
    if (res.status === 401) setToken(null);
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

/* ------------------------------------------------------------------ *
 * Auth                                                                *
 * ------------------------------------------------------------------ */
export async function login(email: string, password: string) {
  const out = await api<{ token: string; user: SessionUser }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  setToken(out.token);
  return out.user;
}

export async function signup(
  fullName: string,
  email: string,
  password: string,
  role: Role = "patient",
  title?: string,
) {
  const out = await api<{ token: string; user: SessionUser }>("/auth/signup", {
    method: "POST",
    body: { fullName, email, password, role, title },
  });
  setToken(out.token);
  return out.user;
}

export function logout() {
  setToken(null);
}

export type PatientRecord = {
  _id: string;
  mrn: string;
  fullName: string;
  dob?: string | undefined;
  gender?: string | undefined;
  bloodGroup?: string | undefined;
  phone?: string | undefined;
};

export type Identity = {
  userId: string;
  email: string;
  fullName: string;
  displayName: string;
  title?: string | undefined;
  role: Role;
  isStaff: boolean;
  patient: PatientRecord | null;
};

/** Signed-in user + linked patient record (when the account is a patient). */
export function useIdentity() {
  const [token, setLocalToken] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLocalToken(getToken());
    setHydrated(true);
    const off = onTokenChange(() => setLocalToken(getToken()));
    return () => {
      off();
    };
  }, []);

  const query = useQuery({
    queryKey: ["identity", token],
    enabled: hydrated && !!token,
    retry: false,
    queryFn: async (): Promise<Identity> => {
      const out = await api<{ user: SessionUser; patient: PatientRecord | null }>("/auth/me");
      return {
        userId: out.user.id,
        email: out.user.email,
        fullName: out.user.fullName,
        displayName: out.user.fullName || out.user.email,
        title: out.user.title,
        role: out.user.role,
        isStaff: out.user.role !== "patient",
        patient: out.patient ?? null,
      };
    },
  });

  return {
    ...query,
    token,
    authLoading: !hydrated || (!!token && query.isLoading),
  };
}

export function useLogoutAction() {
  const qc = useQueryClient();
  return () => {
    logout();
    qc.clear();
  };
}

/* ------------------------------------------------------------------ *
 * Domain helpers                                                      *
 * ------------------------------------------------------------------ */
export const hospital = {
  departments: () => api<any[]>("/hospital/departments"),
  createDepartment: (body: { name: string; code: string; dailyCapacity?: number | undefined }) =>
    api("/hospital/departments", { method: "POST", body }),
  updateDepartment: (id: string, body: Partial<{ name: string; code: string; dailyCapacity: number }>) =>
    api(`/hospital/departments/${id}`, { method: "PATCH", body }),
  deleteDepartment: (id: string) => api(`/hospital/departments/${id}`, { method: "DELETE" }),

  staff: () => api<{ doctors: any[] }>("/hospital/staff"),
  doctors: () => api<any[]>("/hospital/doctors"),
  createDoctor: (body: { fullName: string; specialty?: string | undefined; department: string; consultationMinutes?: number | undefined }) =>
    api("/hospital/doctors", { method: "POST", body }),
  updateDoctor: (
    id: string,
    body: Partial<{ fullName: string; specialty: string; department: string; consultationMinutes: number }>,
  ) => api(`/hospital/doctors/${id}`, { method: "PATCH", body }),
  deleteDoctor: (id: string) => api(`/hospital/doctors/${id}`, { method: "DELETE" }),

  patients: (q = "") => api<any[]>(`/hospital/patients?q=${encodeURIComponent(q)}`),
  createPatient: (body: { fullName: string; dob?: string | undefined; gender?: string | undefined; bloodGroup?: string | undefined; phone?: string | undefined }) =>
    api("/hospital/patients", { method: "POST", body }),
  updatePatient: (
    id: string,
    body: Partial<{ fullName: string; dob: string; gender: string; bloodGroup: string; phone: string }>,
  ) => api(`/hospital/patients/${id}`, { method: "PATCH", body }),
  patient: (id: string) =>
    api<{
      patient: any;
      records: any[];
      prescriptions: any[];
      vitals: any[];
      appointments: any[];
    }>(`/hospital/patients/${id}`),

  appointments: () => api<any[]>("/hospital/appointments"),
  createAppointment: (body: Record<string, unknown>) =>
    api("/hospital/appointments", { method: "POST", body }),
  updateAppointment: (id: string, status: string) =>
    api(`/hospital/appointments/${id}`, { method: "PATCH", body: { status } }),

  createRecord: (body: Record<string, unknown>) => api("/hospital/records", { method: "POST", body }),
  createPrescription: (body: Record<string, unknown>) =>
    api("/hospital/prescriptions", { method: "POST", body }),
  createVitals: (body: Record<string, unknown>) => api("/hospital/vitals", { method: "POST", body }),

  beds: () => api<any[]>("/hospital/beds"),
  createBed: (body: { bedNumber: string; room: string; ward: string; department?: string | undefined; status?: string | undefined; patient?: string | null | undefined }) =>
    api("/hospital/beds", { method: "POST", body }),
  updateBed: (id: string, body: Record<string, unknown>) =>
    api(`/hospital/beds/${id}`, { method: "PATCH", body }),
  deleteBed: (id: string) => api(`/hospital/beds/${id}`, { method: "DELETE" }),
};

export type IntelligenceSnapshot = {
  generatedAt: string;
  health: { score: number; status: string };
  stats: DeptStat[];
  stages: Stage[];
  anomalies: Insight[];
  bottleneck: Insight | null;
  prediction: Insight | null;
  gaps: Insight[];
  trend: { date: string; appointments: number; avgWait: number; occupancy: number }[];
  dataDays: number;
};

export type TriageResponse = {
  urgency: "emergency" | "urgent" | "routine";
  urgencyLevel: string;
  recommendedDepartment: string;
  summary: string;
  preliminaryGuidance: string[];
  redFlags: string[];
  suggestedPreparation: string;
};

export type ClinicalCopilotResponse = {
  soap: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
  };
  medicationSafety: {
    status: "safe" | "caution" | "warning";
    interactionNotes: string;
    dosageReview: string;
  };
  recommendedFollowUpDays: number;
};

export const intelligence = {
  snapshot: () => api<IntelligenceSnapshot>("/intelligence"),
  simulate: (body: {
    appointmentDeltaPct: number;
    doctorAvailabilityDeltaPct: number;
    bedCapacityDeltaPct: number;
  }) => api<Simulation>("/intelligence/simulate", { method: "POST", body }),
  explain: (facts: unknown, question?: string | undefined) =>
    api<{ text: string }>("/intelligence/explain", { method: "POST", body: { facts, question } }),
  patientContext: (patientId: string) =>
    api<{ text: string; record: unknown }>("/intelligence/patient-context", {
      method: "POST",
      body: { patientId },
    }),
  triage: (body: { symptoms: string; age?: number | undefined; gender?: string | undefined; knownConditions?: string | undefined }) =>
    api<TriageResponse>("/intelligence/triage", { method: "POST", body }),
  clinicalCopilot: (body: { roughNotes: string; currentMedications?: string[] | undefined; newPrescription?: string | undefined; vitals?: unknown }) =>
    api<ClinicalCopilotResponse>("/intelligence/clinical-copilot", { method: "POST", body }),
  briefing: () => api<{ text: string; generatedAt: string }>("/intelligence/briefing", { method: "POST" }),
  patientExplain: (body: { recordTitle?: string | undefined; recordSummary?: string | undefined; recordType?: string | undefined; medication?: string | undefined; vitals?: unknown }) =>
    api<{ text: string }>("/intelligence/patient-explain", { method: "POST", body }),
};

export const chat = {
  history: (conversationId: string) =>
    api<{ conversationId: string; messages: { role: string; content: string }[] }>(
      `/chat/conversations/${conversationId}`,
    ),
  send: (message: string, conversationId?: string | undefined) =>
    api<{ conversationId: string; reply: string; usedTools: string[]; facts: unknown }>("/chat", {
      method: "POST",
      body: { message, conversationId },
    }),
};
