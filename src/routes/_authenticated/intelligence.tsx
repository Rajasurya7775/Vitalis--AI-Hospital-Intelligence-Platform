import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  EmptyState,
  InsightCard,
  NarrativeText,
  SectionHeader,
  Stat,
} from "@/components/intelligence-ui";
import { chat, intelligence } from "@/lib/api";

export const Route = createFileRoute("/_authenticated/intelligence")({
  head: () => ({
    meta: [
      { title: "Intelligence engine — Vitalis" },
      {
        name: "description",
        content:
          "Anomaly detection, root-cause analysis, forecasting and what-if simulation across hospital operations.",
      },
      { property: "og:title", content: "Intelligence engine — Vitalis" },
      {
        property: "og:description",
        content: "Detect, explain, predict and simulate hospital operations.",
      },
    ],
  }),
  component: IntelligencePage,
});

const TABS = ["Detected", "Forecast", "Simulation", "Care gaps", "Executive Briefing", "Ask"] as const;

function IntelligencePage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Detected");
  const { data, isPending, error, refetch, isFetching } = useQuery({
    queryKey: ["intelligence"],
    queryFn: intelligence.snapshot,
  });

  if (isPending)
    return (
      <div className="grid place-items-center gap-3 py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <p className="text-xs">Computing baselines, deviations and load indices…</p>
      </div>
    );
  if (error) return <EmptyState title="Engine unavailable" body={String(error)} />;

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow="Hospital intelligence engine"
        title="Detect · explain · predict · simulate"
        description={`Deterministic analytics over ${data.dataDays} days of operational history. The AI layer only narrates validated facts.`}
        action={
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3.5 py-2 text-sm transition-colors hover:bg-accent"
          >
            <RefreshCw className={isFetching ? "size-3.5 animate-spin" : "size-3.5"} /> Recompute
          </button>
        }
      />

      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Load index"
          value={String(data.health.score)}
          sub={data.health.status}
          tone={data.health.score >= 80 ? "danger" : data.health.score >= 68 ? "warn" : "good"}
        />
        <Stat label="Anomalies" value={String(data.anomalies.length)} sub="Beyond 2σ" />
        <Stat
          label="Bottleneck"
          value={data.bottleneck ? "1" : "0"}
          sub={data.bottleneck?.scope ?? "Flow is balanced"}
        />
        <Stat label="Care gaps" value={String(data.gaps.length)} sub="Incomplete workflows" />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "-mb-px border-b-2 border-primary px-3.5 py-2 text-sm text-foreground"
                : "-mb-px border-b-2 border-transparent px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Detected" && (
        <div className="space-y-8">
          {data.anomalies.length === 0 && !data.bottleneck ? (
            <EmptyState
              title="Nothing anomalous"
              body="No metric deviates beyond two standard deviations from its 60-day baseline."
            />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
              {[...data.anomalies, ...(data.bottleneck ? [data.bottleneck] : [])].map((i) => (
                <InsightCard key={i.id} insight={i} />
              ))}
            </div>
          )}

          <div>
            <SectionHeader eyebrow="Baselines" title="Department deviation table" />
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    {["Department", "Volume", "Δ", "Wait", "Δ", "Occupancy", "Load index"].map(
                      (h, i) => (
                        <th key={i} className="px-4 py-2.5 font-normal">
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.stats.map((s: any) => (
                    <tr key={s.dept.id} className="border-t border-border bg-surface">
                      <td className="px-4 py-2.5 text-foreground">{s.dept.name}</td>
                      <td className="num px-4 py-2.5 text-muted-foreground">{s.current.appointments}</td>
                      <Delta value={s.deltas.appointments} />
                      <td className="num px-4 py-2.5 text-muted-foreground">{s.current.wait}m</td>
                      <Delta value={s.deltas.wait} />
                      <td className="num px-4 py-2.5 text-muted-foreground">{s.current.occupancy}%</td>
                      <td className="num px-4 py-2.5 text-foreground">{s.loadIndex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "Forecast" && (
        <div className="space-y-8">
          {data.prediction ? (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
              <InsightCard insight={data.prediction} />
            </div>
          ) : (
            <EmptyState
              title="Not enough history to forecast"
              body="The engine needs more daily operational metrics before it can project volume."
            />
          )}

          <div className="rounded-lg border border-border bg-surface p-5">
            <p className="eyebrow">30-day operational trend</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend}>
                  <defs>
                    <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="date" tick={chartTick} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tick={chartTick} tickLine={false} axisLine={false} width={32} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="appointments"
                    stroke="var(--color-primary)"
                    fill="url(#vol)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-surface p-5">
            <p className="eyebrow">Average waiting time (minutes)</p>
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.trend}>
                  <CartesianGrid stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="date" tick={chartTick} tickLine={false} axisLine={false} minTickGap={28} />
                  <YAxis tick={chartTick} tickLine={false} axisLine={false} width={32} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="wait"
                    stroke="var(--color-warn)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === "Simulation" && <SimulationPanel />}

      {tab === "Care gaps" && (
        <div>
          {data.gaps.length === 0 ? (
            <EmptyState
              title="No open care gaps"
              body="Every recorded investigation has a subsequent clinical record."
            />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
              {data.gaps.map((g: any) => (
                <InsightCard key={g.id} insight={g} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "Executive Briefing" && <ExecutiveBriefingPanel />}

      {tab === "Ask" && <AskPanel />}
    </div>
  );
}

const chartTick = { fill: "var(--color-muted-foreground)", fontSize: 11 };
const tooltipStyle = {
  background: "var(--color-surface-2)",
  border: "1px solid var(--color-border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--color-foreground)",
};

function Delta({ value }: { value: number }) {
  const tone = Math.abs(value) < 8 ? "text-muted-foreground" : value > 0 ? "text-warn" : "text-primary";
  return (
    <td className={`num px-4 py-2.5 ${tone}`}>
      {value > 0 ? "+" : ""}
      {value}%
    </td>
  );
}

function ExecutiveBriefingPanel() {
  const briefing = useMutation({
    mutationFn: () => intelligence.briefing(),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Gemini AI Leadership Copilot</p>
            <h3 className="text-xl font-medium text-foreground">Daily Hospital Executive Briefing</h3>
            <p className="mt-1 max-w-xl text-xs text-muted-foreground">
              Synthesizes real-time metrics across 60-day baselines, acute bottlenecks, forecasting, and care gaps into an executive operational action plan.
            </p>
          </div>
          <button
            onClick={() => briefing.mutate()}
            disabled={briefing.isPending}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {briefing.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Sparkles className="size-4" />
            )}
            Generate Daily Briefing
          </button>
        </div>

        {briefing.data && (
          <div className="mt-6 border-t border-border pt-6">
            <div className="flex items-center justify-between mb-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                <Sparkles className="size-3.5" /> Live Operational Briefing
              </span>
              <span className="text-[11px] text-muted-foreground">
                Generated {new Date(briefing.data.generatedAt).toLocaleTimeString()}
              </span>
            </div>
            <div className="rounded-md border border-border bg-surface-2 p-5">
              <NarrativeText text={briefing.data.text} />
            </div>
          </div>
        )}

        {!briefing.data && !briefing.isPending && (
          <div className="mt-6 rounded-md border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            Click &quot;Generate Daily Briefing&quot; to synthesize today&apos;s hospital operations into an executive briefing.
          </div>
        )}
      </div>
    </div>
  );
}

function SimulationPanel() {
  const [appointmentDeltaPct, setA] = useState(20);
  const [doctorAvailabilityDeltaPct, setD] = useState(-10);
  const [bedCapacityDeltaPct, setB] = useState(0);

  const sim = useMutation({
    mutationFn: () =>
      intelligence.simulate({
        appointmentDeltaPct,
        doctorAvailabilityDeltaPct,
        bedCapacityDeltaPct,
      }),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="rounded-lg border border-border bg-surface p-5">
        <p className="eyebrow">Scenario inputs</p>
        <div className="mt-5 space-y-6">
          <Slider label="Appointment demand" value={appointmentDeltaPct} min={-50} max={100} onChange={setA} />
          <Slider
            label="Clinician availability"
            value={doctorAvailabilityDeltaPct}
            min={-50}
            max={50}
            onChange={setD}
          />
          <Slider label="Bed capacity" value={bedCapacityDeltaPct} min={-30} max={50} onChange={setB} />
        </div>
        <button
          onClick={() => sim.mutate()}
          disabled={sim.isPending}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {sim.isPending && <Loader2 className="size-4 animate-spin" />} Run simulation
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
          Queueing approximation over current department load. Directional guidance, not a
          guarantee.
        </p>
      </div>

      <div>
        {!sim.data ? (
          <EmptyState
            title="No scenario run yet"
            body="Adjust demand, staffing and capacity, then run the simulation to see the projected effect on waiting time, occupancy and utilisation."
          />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
              <Compare label="Avg wait" cur={sim.data.current.wait} next={sim.data.simulated.wait} unit="m" />
              <Compare
                label="Occupancy"
                cur={sim.data.current.occupancy}
                next={sim.data.simulated.occupancy}
                unit="%"
              />
              <Compare
                label="Utilisation"
                cur={sim.data.current.utilization}
                next={sim.data.simulated.utilization}
                unit="%"
              />
              <Compare
                label="Daily volume"
                cur={sim.data.current.appointments}
                next={sim.data.simulated.appointments}
                unit=""
              />
            </div>

            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Department impact</p>
              <div className="mt-4 space-y-3">
                {sim.data.departments.map((d) => (
                  <div key={d.name} className="flex items-center gap-3">
                    <span className="w-40 shrink-0 truncate text-sm text-muted-foreground">
                      {d.name}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className={
                          d.risk === "critical"
                            ? "h-full bg-danger"
                            : d.risk === "elevated"
                              ? "h-full bg-warn"
                              : "h-full bg-primary"
                        }
                        style={{ width: `${Math.min(100, d.simulatedLoad)}%` }}
                      />
                    </div>
                    <span className="num w-24 shrink-0 text-right text-xs text-muted-foreground">
                      {d.currentLoad} → {d.simulatedLoad}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {sim.data.bottlenecks.length > 0 && (
              <div className="rounded-lg border border-border bg-surface p-5">
                <p className="eyebrow">Predicted failure points</p>
                <ul className="mt-2 space-y-1.5">
                  {sim.data.bottlenecks.map((b) => (
                    <li key={b} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="mt-[7px] size-1 shrink-0 rounded-full bg-danger" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Notes</p>
              <ul className="mt-2 space-y-1.5">
                {sim.data.notes.map((n) => (
                  <li key={n} className="text-sm leading-relaxed text-muted-foreground">
                    {n}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs text-muted-foreground">
        {label}
        <span className="num text-foreground">
          {value > 0 ? "+" : ""}
          {value}%
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--color-primary)]"
      />
    </label>
  );
}

function Compare({
  label,
  cur,
  next,
  unit,
}: {
  label: string;
  cur: number;
  next: number;
  unit: string;
}) {
  const delta = next - cur;
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="num mt-2 text-2xl text-foreground">
        {next}
        {unit}
      </p>
      <p
        className={
          delta > 0
            ? "num mt-1 text-xs text-warn"
            : delta < 0
              ? "num mt-1 text-xs text-primary"
              : "num mt-1 text-xs text-muted-foreground"
        }
      >
        {delta > 0 ? "+" : ""}
        {Number(delta.toFixed(1))}
        {unit} vs now ({cur}
        {unit})
      </p>
    </div>
  );
}

const SUGGESTIONS = [
  "Why did waiting times rise this week?",
  "Which department is closest to failing?",
  "What should operations prioritise tomorrow?",
];

function AskPanel() {
  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const ask = useMutation({
    mutationFn: (q: string) => chat.send(q, conversationId),
    onSuccess: (out) => setConversationId(out.conversationId),
  });

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-surface p-5">
        <p className="eyebrow">Ask the engine</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The question is answered from computed facts only — department deviations, load indices,
          detected anomalies, the forecast and open care gaps.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) ask.mutate(question.trim());
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={500}
            placeholder="Ask about operations…"
            className="flex-1 rounded-md border border-input bg-surface-2 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={ask.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {ask.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => {
                setQuestion(s);
                ask.mutate(s);
              }}
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {ask.data && (
        <div className="rounded-lg border border-border bg-surface p-5">
          <p className="flex items-center gap-2 text-sm text-foreground">
            <Sparkles className="size-4 text-primary" /> Grounded answer
          </p>
          <NarrativeText text={ask.data.reply} />
          {ask.data.usedTools.length > 0 && (
            <p className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground">
              Tools used: {ask.data.usedTools.join(", ")}
            </p>
          )}
          <details className="mt-4">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
              View the facts supplied to the model
            </summary>
            <pre className="num mt-2 max-h-64 overflow-auto rounded-md bg-surface-2 p-3 text-[11px] leading-relaxed text-muted-foreground">
              {JSON.stringify(ask.data.facts, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
