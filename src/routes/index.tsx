import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Brain,
  GitBranch,
  LineChart,
  ShieldCheck,
  SlidersHorizontal,
  Waves,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vitalis — Smart Hospital Intelligence Platform" },
      {
        name: "description",
        content:
          "A hospital operating platform with an intelligence engine that detects anomalies, finds root causes, predicts load and simulates scenarios.",
      },
      { property: "og:title", content: "Vitalis — Smart Hospital Intelligence Platform" },
      {
        property: "og:description",
        content:
          "Hospital operations, explained. Anomaly detection, root-cause analysis, bottleneck mapping, forecasting and what-if simulation.",
      },
    ],
  }),
  component: Landing,
});

const CAPABILITIES = [
  {
    icon: Waves,
    title: "Anomaly detection",
    body: "Z-score and deviation testing over a 60-day baseline across volume, waiting time, occupancy and utilisation.",
  },
  {
    icon: GitBranch,
    title: "Root-cause analysis",
    body: "Every flagged metric is decomposed into contributing factors before a single word of narrative is written.",
  },
  {
    icon: Activity,
    title: "Bottleneck mapping",
    body: "The hospital is modelled as a flow. A composite load index ranks which stage is actually constraining throughput.",
  },
  {
    icon: LineChart,
    title: "Operational forecasting",
    body: "Least-squares trend projection on recorded volume — and an honest refusal when history is too thin.",
  },
  {
    icon: SlidersHorizontal,
    title: "Scenario simulation",
    body: "Move appointment demand, clinician availability and bed capacity, then read the estimated downstream effect.",
  },
  {
    icon: ShieldCheck,
    title: "Care-flow gap detection",
    body: "Finds incomplete workflows — a result available with no follow-up action recorded against it.",
  },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="flex h-14 items-center gap-3 px-5 sm:px-8">
          <span className="grid size-6 place-items-center rounded-[5px] bg-primary text-primary-foreground">
            <Activity className="size-3.5" strokeWidth={2.5} />
          </span>
          <span className="font-display text-lg">Vitalis</span>
          <span className="ml-2 hidden text-xs text-muted-foreground sm:inline">
            Hospital Intelligence Platform
          </span>
          <Link
            to="/auth"
            className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Enter platform <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 aurora" aria-hidden />
        <div className="absolute inset-0 grid-fade" aria-hidden />
        <div className="relative px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
            {/* Left Content */}
            <div className="z-10">
              <p className="eyebrow rise">Operational intelligence for hospitals</p>
              <h1 className="mt-4 max-w-2xl text-[2.7rem] leading-[1.02] rise sm:text-6xl lg:text-7xl">
                The hospital runs.
                <br />
                <span className="italic text-primary">Vitalis explains why.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground rise sm:text-lg">
                A working hospital platform for administrators, doctors and patients — with an
                intelligence engine on top that detects what changed, works out what caused it,
                estimates what happens next, and says plainly when the data isn't good enough to know.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Open the command center <ArrowRight className="size-4" />
                </Link>

              </div>
            </div>

{/* Right-side Hero Visual */}
<div className="relative flex w-full items-center justify-center lg:justify-end">
  <div className="relative w-full max-w-[760px] xl:max-w-[820px]">
    <img
      src="/hero-image.png"
      alt="Vitalis Smart Hospital Intelligence"
      className="
        block
        h-auto
        w-full
        object-contain
        drop-shadow-[0_0_50px_rgba(45,212,191,0.12)]
        transition-transform
        duration-700
        hover:scale-[1.015]
      "
      loading="eager"
    />
  </div>
</div>
          </div>

          {/* Bottom Metric Cards */}
          <dl className="mt-12 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
            {[
              ["50+", "days of operational history"],
              ["6", "clinical departments modelled"],
              ["Multi", "intelligence capabilities"],
              ["3", "connected role workspaces"],
            ].map(([value, label]) => (
              <div key={label} className="bg-surface/80 px-5 py-5 backdrop-blur-sm">
                <dt className="num text-3xl text-foreground">{value}</dt>
                <dd className="mt-1 text-xs leading-snug text-muted-foreground">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-b border-border px-5 py-16 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">The engine</p>
            <h2 className="mt-2 max-w-2xl text-3xl sm:text-4xl">
              Statistics decide what is true. The language model only explains it.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Deterministic analytics produce validated facts. Those facts — and nothing else — are
            handed to the reasoning layer, which writes the narrative and is instructed to refuse
            when evidence is missing.
          </p>
        </div>

        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((c) => (
            <article key={c.title} className="group bg-surface p-6 transition-colors hover:bg-surface-2">
              <c.icon className="size-5 text-primary" strokeWidth={1.6} />
              <h3 className="mt-4 text-xl">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8">
        <div className="panel relative overflow-hidden p-8 sm:p-12">
          <div className="absolute inset-0 aurora opacity-70" aria-hidden />
          <div className="relative max-w-2xl">
            <Brain className="size-6 text-primary" strokeWidth={1.6} />
            <h2 className="mt-4 text-3xl sm:text-4xl">Not a chatbot bolted onto a database.</h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Patients book. Doctors consult, prescribe and record observations. Every action
              lands on the patient timeline and moves the operational metrics — which is exactly what
              the intelligence engine reads. One connected system, end to end.
            </p>
            <Link
              to="/auth"
              className="mt-7 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Start the walkthrough <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-5 py-8 text-xs text-muted-foreground sm:px-8">
        <p>
          Vitalis · Meridian General Hospital is fictional. All patients, clinicians and records are
          demo data and must not be used for clinical decisions.
        </p>
      </footer>
    </div>
  );
}
