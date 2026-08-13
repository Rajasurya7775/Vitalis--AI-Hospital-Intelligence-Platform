/** Types mirroring the deterministic engine output from the MongoDB backend. */
export type Severity = "normal" | "elevated" | "critical";
export type Confidence = "low" | "medium" | "high";

export type Evidence = { label: string; value: string };

export type Insight = {
  id: string;
  kind: "anomaly" | "bottleneck" | "prediction" | "care_gap";
  scope: string;
  title: string;
  severity: Severity;
  observation: string;
  evidence: Evidence[];
  analysis: string;
  contributors: string[];
  prediction?: string;
  recommendation: string;
  confidence: Confidence;
  metric?: string;
};

export type DeptStat = {
  dept: { id: string; name: string; code: string; dailyCapacity: number };
  current: { appointments: number; wait: number; occupancy: number; utilization: number };
  baseline: { appointments: number; wait: number; occupancy: number; utilization: number };
  deltas: { appointments: number; wait: number; occupancy: number; utilization: number };
  z: { appointments: number; wait: number };
  loadIndex: number;
  historyDays: number;
};

export type Stage = {
  stage: string;
  department: string;
  load: number;
  status: "normal" | "moderate" | "high";
  detail: string;
};

export type Simulation = {
  current: { wait: number; occupancy: number; utilization: number; appointments: number };
  simulated: { wait: number; occupancy: number; utilization: number; appointments: number };
  departments: {
    name: string;
    currentLoad: number;
    simulatedLoad: number;
    risk: "stable" | "elevated" | "critical";
  }[];
  bottlenecks: string[];
  notes: string[];
};
