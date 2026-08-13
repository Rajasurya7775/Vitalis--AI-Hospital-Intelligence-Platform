/**
 * HOSPITAL INTELLIGENCE ENGINE — deterministic analytics layer.
 *
 * Pure statistics over real hospital rows. No LLM here.
 * The AI layer (lib/ai.js) may only explain the structured facts produced by
 * this file; it never touches the database and never invents evidence.
 */

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const stdev = (xs) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const round = (n, d = 1) => Number(Number(n || 0).toFixed(d));
const pct = (cur, base) => (base === 0 ? 0 : ((cur - base) / base) * 100);

export const RECENT_WINDOW = 5;
export const BASELINE_MIN_DAYS = 21;

/* ------------------------------------------------------------------ *
 * 1. Department statistics (recent window vs. historical baseline)     *
 * ------------------------------------------------------------------ */
export function buildDeptStats(metrics, departments) {
  const dates = [...new Set(metrics.map((m) => m.metricDate))].sort().reverse();
  const recent = new Set(dates.slice(0, RECENT_WINDOW));
  const baselineDates = new Set(dates.slice(RECENT_WINDOW));

  return departments.map((dept) => {
    const rows = metrics.filter((m) => String(m.department) === String(dept._id));
    const rec = rows.filter((r) => recent.has(r.metricDate));
    const base = rows.filter((r) => baselineDates.has(r.metricDate));
    const pick = (rs, k) => rs.map((r) => Number(r[k] || 0));

    const current = {
      appointments: round(mean(pick(rec, "appointmentsCount")), 0),
      wait: round(mean(pick(rec, "avgWaitMinutes"))),
      occupancy: round(mean(pick(rec, "bedOccupancyPct"))),
      utilization: round(mean(pick(rec, "doctorUtilizationPct"))),
      cancellations: round(mean(pick(rec, "cancellations")), 1),
    };
    const baseline = {
      appointments: round(mean(pick(base, "appointmentsCount")), 0),
      wait: round(mean(pick(base, "avgWaitMinutes"))),
      occupancy: round(mean(pick(base, "bedOccupancyPct"))),
      utilization: round(mean(pick(base, "doctorUtilizationPct"))),
      cancellations: round(mean(pick(base, "cancellations")), 1),
    };

    const sdAppt = stdev(pick(base, "appointmentsCount"));
    const sdWait = stdev(pick(base, "avgWaitMinutes"));

    const loadIndex = round(
      current.utilization * 0.45 +
        current.occupancy * 0.25 +
        Math.min(100, (current.wait / 45) * 100) * 0.3,
    );

    return {
      dept: {
        id: String(dept._id),
        name: dept.name,
        code: dept.code,
        dailyCapacity: dept.dailyCapacity,
      },
      current,
      baseline,
      deltas: {
        appointments: round(pct(current.appointments, baseline.appointments)),
        wait: round(pct(current.wait, baseline.wait)),
        occupancy: round(pct(current.occupancy, baseline.occupancy)),
        utilization: round(pct(current.utilization, baseline.utilization)),
      },
      z: {
        appointments: sdAppt ? round((current.appointments - baseline.appointments) / sdAppt) : 0,
        wait: sdWait ? round((current.wait - baseline.wait) / sdWait) : 0,
      },
      loadIndex,
      historyDays: rows.length,
    };
  });
}

function buildContributors(s) {
  const c = [];
  if (s.deltas.appointments > 8)
    c.push(`Appointment volume up ${s.deltas.appointments}% vs baseline`);
  if (s.deltas.utilization > 5)
    c.push(`Clinician utilisation up ${s.deltas.utilization}% (now ${s.current.utilization}%)`);
  if (s.current.utilization > 85)
    c.push("Clinician utilisation above the 85% saturation threshold");
  if (s.deltas.occupancy > 5)
    c.push(`Bed occupancy up ${s.deltas.occupancy}% (now ${s.current.occupancy}%)`);
  if (s.current.cancellations > s.baseline.cancellations * 1.2)
    c.push("Cancellation rate above baseline, indicating rescheduling pressure");
  if (!c.length) c.push("No single dominant driver detected in the available metrics");
  return c;
}

/* ------------------------------------------------------------------ *
 * 2. Anomaly detection (z-score + relative deviation)                  *
 * ------------------------------------------------------------------ */
export function detectAnomalies(stats) {
  const out = [];

  for (const s of stats) {
    if (s.historyDays < BASELINE_MIN_DAYS) continue;

    const checks = [
      {
        key: "appointments",
        label: "Appointment volume",
        unit: "/day",
        cur: s.current.appointments,
        base: s.baseline.appointments,
        delta: s.deltas.appointments,
        z: s.z.appointments,
      },
      {
        key: "wait",
        label: "Average waiting time",
        unit: " min",
        cur: s.current.wait,
        base: s.baseline.wait,
        delta: s.deltas.wait,
        z: s.z.wait,
      },
    ];

    for (const c of checks) {
      if (!(Math.abs(c.z) >= 2 || Math.abs(c.delta) >= 20)) continue;
      const severity = Math.abs(c.z) >= 3 || Math.abs(c.delta) >= 35 ? "critical" : "elevated";

      out.push({
        id: `anomaly-${s.dept.code}-${c.key}`,
        kind: "anomaly",
        scope: s.dept.name,
        title: `${c.label} ${c.delta > 0 ? "above" : "below"} baseline in ${s.dept.name}`,
        severity,
        observation: `${c.label} in ${s.dept.name} is averaging ${c.cur}${c.unit} over the last ${RECENT_WINDOW} days, against a ${s.historyDays - RECENT_WINDOW}-day baseline of ${c.base}${c.unit}.`,
        evidence: [
          { label: "Current (5-day mean)", value: `${c.cur}${c.unit}` },
          { label: "Baseline mean", value: `${c.base}${c.unit}` },
          { label: "Deviation", value: `${c.delta > 0 ? "+" : ""}${c.delta}%` },
          { label: "Standard deviations", value: `${c.z > 0 ? "+" : ""}${c.z}σ` },
        ],
        analysis: `The deviation sits ${Math.abs(c.z)}σ from the historical distribution, which is outside normal day-to-day variation for this department.`,
        contributors: buildContributors(s),
        recommendation:
          c.key === "wait"
            ? "Review clinician rostering and appointment spacing for the affected hours."
            : "Check referral inflow and appointment distribution across the week.",
        confidence: Math.abs(c.z) >= 3 ? "high" : "medium",
        metric: { current: c.cur, baseline: c.base, deltaPct: c.delta, unit: c.unit.trim() },
      });
    }
  }

  return out.sort((a, b) => Math.abs(b.metric?.deltaPct ?? 0) - Math.abs(a.metric?.deltaPct ?? 0));
}

/* ------------------------------------------------------------------ *
 * 3. Workflow bottleneck detection                                     *
 * ------------------------------------------------------------------ */
const STAGE_MAP = {
  EMR: "Triage & acute intake",
  GEN: "Consultation",
  CAR: "Specialist review",
  ORT: "Specialist review",
  PED: "Consultation",
  LAB: "Investigation & diagnostics",
};

export function detectBottlenecks(stats) {
  const stages = stats
    .map((s) => ({
      stage: STAGE_MAP[s.dept.code] ?? s.dept.name,
      department: s.dept.name,
      load: s.loadIndex,
      status: s.loadIndex >= 80 ? "high" : s.loadIndex >= 65 ? "moderate" : "normal",
      detail: `Utilisation ${s.current.utilization}% · wait ${s.current.wait} min · occupancy ${s.current.occupancy}%`,
    }))
    .sort((a, b) => b.load - a.load);

  const worst = stats.slice().sort((a, b) => b.loadIndex - a.loadIndex)[0];
  if (!worst || worst.loadIndex < 65) return { stages, insight: null };

  return {
    stages,
    insight: {
      id: `bottleneck-${worst.dept.code}`,
      kind: "bottleneck",
      scope: worst.dept.name,
      title: `${STAGE_MAP[worst.dept.code] ?? worst.dept.name} is the primary operational bottleneck`,
      severity: worst.loadIndex >= 80 ? "critical" : "elevated",
      observation: `${worst.dept.name} carries the highest composite load index in the hospital at ${worst.loadIndex}/100.`,
      evidence: [
        { label: "Load index", value: `${worst.loadIndex}/100` },
        { label: "Clinician utilisation", value: `${worst.current.utilization}%` },
        { label: "Average wait", value: `${worst.current.wait} min` },
        { label: "Bed occupancy", value: `${worst.current.occupancy}%` },
      ],
      analysis:
        "The load index weights clinician utilisation (45%), bed occupancy (25%) and waiting time against a 45-minute ceiling (30%). This stage is constraining downstream flow.",
      contributors: buildContributors(worst),
      prediction:
        worst.current.utilization > 85
          ? "Sustained utilisation above 85% typically pushes waiting time up non-linearly over the following days."
          : undefined,
      recommendation: `Rebalance capacity into ${worst.dept.name} during peak hours, or spread bookings away from its busiest slots.`,
      confidence: worst.historyDays >= BASELINE_MIN_DAYS ? "high" : "low",
    },
  };
}

/* ------------------------------------------------------------------ *
 * 4. Predictive intelligence (least-squares trend, 14-day window)      *
 * ------------------------------------------------------------------ */
export function forecast(metrics) {
  const byDate = new Map();
  const waitByDate = new Map();
  for (const m of metrics) {
    byDate.set(m.metricDate, (byDate.get(m.metricDate) ?? 0) + Number(m.appointmentsCount || 0));
    waitByDate.set(m.metricDate, [
      ...(waitByDate.get(m.metricDate) ?? []),
      Number(m.avgWaitMinutes || 0),
    ]);
  }
  const dates = [...byDate.keys()].sort();
  const window = dates.slice(-14);

  if (window.length < 10) {
    return {
      id: "prediction-volume",
      kind: "prediction",
      scope: "Hospital-wide",
      title: "Insufficient historical data for a reliable forecast",
      severity: "normal",
      observation: `Only ${window.length} days of operational history are available.`,
      evidence: [{ label: "Days of history", value: String(window.length) }],
      analysis: "A trend estimate requires at least 10 consecutive days of recorded metrics.",
      contributors: [],
      recommendation: "Continue recording daily operational metrics; forecasting unlocks automatically.",
      confidence: "low",
    };
  }

  const ys = window.map((d) => byDate.get(d) ?? 0);
  const n = ys.length;
  const xs = ys.map((_, i) => i);
  const mx = mean(xs);
  const my = mean(ys);
  const slope =
    xs.reduce((a, x, i) => a + (x - mx) * ((ys[i] ?? 0) - my), 0) /
    xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const nextDay = Math.round(my + slope * (n - mx));
  const residual = Math.sqrt(mean(ys.map((y, i) => (y - (my + slope * ((xs[i] ?? 0) - mx))) ** 2)));
  const lastDate = dates[dates.length - 1] ?? "";
  const todayWait = round(mean(waitByDate.get(lastDate) ?? [0]));
  const direction = slope > 0.5 ? "rising" : slope < -0.5 ? "easing" : "flat";

  return {
    id: "prediction-volume",
    kind: "prediction",
    scope: "Hospital-wide",
    title: `Appointment load is ${direction} — ~${nextDay} expected tomorrow`,
    severity: slope > 3 ? "elevated" : "normal",
    observation: `A least-squares trend across the last ${n} days projects roughly ${nextDay} appointments tomorrow (±${Math.round(residual)}).`,
    evidence: [
      { label: "Trend", value: `${slope > 0 ? "+" : ""}${round(slope)} appointments/day` },
      { label: "14-day mean", value: `${Math.round(my)}/day` },
      { label: "Projection", value: `${nextDay} ±${Math.round(residual)}` },
      { label: "Latest recorded wait", value: `${todayWait} min` },
    ],
    analysis:
      "This is a linear extrapolation of recorded volume only. It does not account for scheduled leave, public holidays or referral changes.",
    contributors: [],
    prediction:
      slope > 3
        ? "If the trend holds, waiting time is likely to keep climbing before it stabilises."
        : "No material change in load expected over the next 24 hours.",
    recommendation:
      slope > 3
        ? "Pre-position additional clinic capacity for the next two days."
        : "No capacity action required; keep monitoring.",
    confidence: n >= 14 && residual < my * 0.15 ? "high" : "medium",
  };
}

/* ------------------------------------------------------------------ *
 * 5. What-if scenario simulator                                        *
 * ------------------------------------------------------------------ */
export function simulate(stats, input) {
  const a = 1 + (Number(input.appointmentDeltaPct) || 0) / 100;
  const d = 1 + (Number(input.doctorAvailabilityDeltaPct) || 0) / 100;
  const b = 1 + (Number(input.bedCapacityDeltaPct) || 0) / 100;

  const agg = (sel) => round(mean(stats.map(sel)));
  const totalAppt = Math.round(stats.reduce((acc, s) => acc + s.current.appointments, 0));

  const cur = {
    wait: agg((s) => s.current.wait),
    occupancy: agg((s) => s.current.occupancy),
    utilization: agg((s) => s.current.utilization),
    appointments: totalAppt,
  };

  // Queueing-flavoured model: waiting time responds super-linearly to the
  // demand/capacity ratio once utilisation approaches saturation.
  const ratio = a / Math.max(0.4, d);
  const simUtil = Math.min(100, round(cur.utilization * ratio));
  const pressure = Math.max(0.5, (100 - cur.utilization) / Math.max(3, 100 - simUtil));
  const simWait = round(cur.wait * Math.pow(ratio, 1.35) * Math.max(1, pressure * 0.85));
  const simOcc = Math.min(99, round((cur.occupancy * a) / Math.max(0.5, b)));

  const departments = stats
    .map((s) => {
      const util = Math.min(100, s.current.utilization * ratio);
      const simLoad = round(
        util * 0.45 +
          Math.min(99, (s.current.occupancy * a) / b) * 0.25 +
          Math.min(100, ((s.current.wait * Math.pow(ratio, 1.35)) / 45) * 100) * 0.3,
      );
      return {
        name: s.dept.name,
        currentLoad: s.loadIndex,
        simulatedLoad: simLoad,
        risk: simLoad >= 85 ? "critical" : simLoad >= 72 ? "elevated" : "stable",
      };
    })
    .sort((x, y) => y.simulatedLoad - x.simulatedLoad);

  return {
    current: cur,
    simulated: {
      wait: simWait,
      occupancy: simOcc,
      utilization: simUtil,
      appointments: Math.round(totalAppt * a),
    },
    departments,
    bottlenecks: departments.filter((x) => x.simulatedLoad >= 78).map((x) => x.name),
    notes: [
      "Simulated values are estimates from a queueing-style capacity model, not guaranteed outcomes.",
      "The model uses recorded 5-day averages as its starting state.",
    ],
  };
}

/* ------------------------------------------------------------------ *
 * 6. Care / workflow gap detection                                     *
 * ------------------------------------------------------------------ */
export function detectCareGaps(investigations, followUpsByPatient) {
  const gaps = [];
  for (const inv of investigations) {
    const later = (followUpsByPatient.get(inv.patientId) ?? []).filter(
      (dt) => new Date(dt).getTime() > new Date(inv.createdAt).getTime(),
    );
    if (later.length) continue;
    gaps.push({
      id: `gap-${inv.patientId}-${inv.createdAt}`,
      kind: "care_gap",
      scope: inv.patientName,
      title: "Investigation result with no recorded follow-up action",
      severity: "elevated",
      observation: `"${inv.title}" was recorded on ${new Date(inv.createdAt).toLocaleDateString()} and no subsequent clinical record exists for this patient.`,
      evidence: [
        { label: "Patient", value: inv.patientName },
        { label: "Record", value: inv.title },
        { label: "Recorded", value: new Date(inv.createdAt).toLocaleDateString() },
      ],
      analysis:
        "The workflow sequence appointment → consultation → investigation → follow-up is incomplete for this patient.",
      contributors: ["No clinical record created after the investigation result"],
      recommendation: "Confirm whether a follow-up review is required and record the outcome.",
      confidence: "medium",
    });
  }
  return gaps.slice(0, 8);
}

export function hospitalHealth(stats) {
  const load = mean(stats.map((s) => s.loadIndex));
  const status = load >= 80 ? "Under strain" : load >= 68 ? "Elevated" : "Stable";
  return { score: round(load), status };
}

export function aggregateTrend(metrics) {
  const byDate = new Map();
  for (const m of metrics) {
    const e = byDate.get(m.metricDate) ?? { appointments: 0, wait: [], occ: [] };
    e.appointments += Number(m.appointmentsCount || 0);
    e.wait.push(Number(m.avgWaitMinutes || 0));
    e.occ.push(Number(m.bedOccupancyPct || 0));
    byDate.set(m.metricDate, e);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-30)
    .map(([date, v]) => ({
      date,
      appointments: v.appointments,
      wait: round(mean(v.wait)),
      occupancy: round(mean(v.occ)),
    }));
}
