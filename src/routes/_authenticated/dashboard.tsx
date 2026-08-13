import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Loader2, Stethoscope } from "lucide-react";

import { EmptyState, InsightCard, SectionHeader, Stat } from "@/components/intelligence-ui";
import { hospital, intelligence, useIdentity } from "@/lib/api";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview — Vitalis Hospital Intelligence" },
      {
        name: "description",
        content: "Your hospital overview: live operations, clinical workload and AI-detected issues.",
      },
      { property: "og:title", content: "Overview — Vitalis" },
      { property: "og:description", content: "Live hospital operations and intelligence overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data: identity, authLoading } = useIdentity();

  if (authLoading || !identity) {
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  }

  if (identity.role === "admin") return <AdminOverview />;
  if (identity.role === "doctor") return <DoctorOverview />;
  return (
    <PatientOverview
      patientId={identity.patient?._id}
      name={identity.displayName ?? ""}
    />
  );
}

/* ----------------------------- Admin ----------------------------- */

function AdminOverview() {
  const { data, isPending, error } = useQuery({
    queryKey: ["intelligence"],
    queryFn: intelligence.snapshot,
  });

  if (isPending) return <Loading label="Running the intelligence engine" />;
  if (error || !data)
    return <EmptyState title="Intelligence unavailable" body={String(error ?? "No data")} />;

  const priority = [...data.anomalies, ...(data.bottleneck ? [data.bottleneck] : [])].slice(0, 4);

  return (
    <div className="space-y-10">
      <div>
        <SectionHeader
          eyebrow="Command center"
          title="Hospital state"
          description={`Computed from ${data.dataDays} days of operational history across ${data.stats.length} departments.`}
          action={
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3.5 py-2 text-sm transition-colors hover:bg-accent"
            >
              Open intelligence <ArrowRight className="size-3.5" />
            </Link>
          }
        />
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Hospital load index"
            value={String(data.health.score)}
            sub={data.health.status}
            tone={data.health.score >= 80 ? "danger" : data.health.score >= 68 ? "warn" : "good"}
          />
          <Stat
            label="Open anomalies"
            value={String(data.anomalies.length)}
            sub="Metrics beyond 2σ of their 60-day baseline"
            tone={data.anomalies.length ? "warn" : "good"}
          />
          <Stat
            label="Forecast"
            value={data.prediction ? data.prediction.title : "n/a"}
            sub={data.prediction ? `${data.prediction.confidence} confidence` : "Not enough history"}
          />
          <Stat
            label="Care-flow gaps"
            value={String(data.gaps.length)}
            sub="Investigations with no recorded follow-up"
            tone={data.gaps.length ? "warn" : "good"}
          />
        </div>
      </div>

      <div>
        <SectionHeader eyebrow="Detected" title="What needs attention" />
        {priority.length === 0 ? (
          <EmptyState
            title="No deviations detected"
            body="Every tracked metric is within two standard deviations of its baseline."
          />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
            {priority.map((i) => (
              <InsightCard key={i.id} insight={i} />
            ))}
          </div>
        )}
      </div>

      <div>
        <SectionHeader eyebrow="Flow" title="Where the hospital is constrained" />
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {data.stages.map((s) => (
            <div key={`${s.stage}-${s.department}`} className="bg-surface px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-foreground">{s.stage}</p>
                <span
                  className={
                    s.status === "high"
                      ? "text-xs text-danger"
                      : s.status === "moderate"
                        ? "text-xs text-warn"
                        : "text-xs text-muted-foreground"
                  }
                >
                  {s.load}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                {s.department}
              </p>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-2">
                <div
                  className={
                    s.status === "high"
                      ? "h-full bg-danger"
                      : s.status === "moderate"
                        ? "h-full bg-warn"
                        : "h-full bg-primary"
                  }
                  style={{ width: `${Math.min(100, s.load)}%` }}
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Doctor ----------------------------- */

function DoctorOverview() {
  const { data, isPending } = useQuery({
    queryKey: ["appointments"],
    queryFn: hospital.appointments,
  });

  if (isPending || !data) return <Loading label="Loading your clinic" />;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = data.filter((a: any) => new Date(a.scheduledAt) >= startOfDay);
  const upcoming = today.filter((a: any) => a.status === "scheduled");

  return (
    <div className="space-y-10">
      <div>
        <SectionHeader eyebrow="Clinic" title="Today at a glance" />
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
          <Stat label="Upcoming appointments" value={String(upcoming.length)} sub="From now onward" />
          <Stat
            label="Completed"
            value={String(today.filter((a: any) => a.status === "completed").length)}
            sub="Consultations closed today"
          />
          <Stat label="Scheduled today" value={String(today.length)} sub="All statuses" />
        </div>
      </div>

      <div>
        <SectionHeader
          eyebrow="Queue"
          title="Your patients"
          action={
            <Link
              to="/patients"
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3.5 py-2 text-sm transition-colors hover:bg-accent"
            >
              Patient records <ArrowRight className="size-3.5" />
            </Link>
          }
        />
        {upcoming.length === 0 ? (
          <EmptyState title="Nothing scheduled" body="No upcoming appointments in your clinic." />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
            {upcoming.map((a: any) => (
              <Link
                key={a._id}
                to="/patients/$patientId"
                params={{ patientId: a.patient?._id ?? "" }}
                className="flex items-center gap-4 bg-surface px-5 py-4 transition-colors hover:bg-surface-2"
              >
                <Stethoscope className="size-4 shrink-0 text-primary" strokeWidth={1.6} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">{a.patient?.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.reason}</p>
                </div>
                <span className="num shrink-0 text-xs text-muted-foreground">
                  {new Date(a.scheduledAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Patient ----------------------------- */

function PatientOverview({ patientId, name }: { patientId?: string | undefined; name: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["patient", patientId],
    enabled: !!patientId,
    queryFn: () => hospital.patient(patientId!),
  });

  if (!patientId)
    return (
      <EmptyState
        title="No patient record yet"
        body="Your account is not linked to a patient record. Contact the front desk to have one created."
      />
    );
  if (isPending || !data) return <Loading label="Loading your health record" />;

  const next = data.appointments.find(
    (a: any) => a.status === "scheduled" && new Date(a.scheduledAt) > new Date(),
  );

  return (
    <div className="space-y-10">
      <div>
        <SectionHeader eyebrow="Your health" title={`Hello, ${name.split(" ")[0]}`} />
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
          <Stat
            label="Next appointment"
            value={
              next
                ? new Date(next.scheduledAt).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                  })
                : "—"
            }
            sub={next ? `${next.doctor?.fullName ?? "Clinician"} · ${next.doctor?.specialty ?? ""}` : "Nothing booked"}
          />
          <Stat
            label="Active prescriptions"
            value={String(data.prescriptions.length)}
            sub="Most recent first"
          />
          <Stat
            label="Record entries"
            value={String(data.records.length)}
            sub="Your care timeline"
          />
        </div>
      </div>

      <div>
        <SectionHeader
          eyebrow="Care"
          title="Your timeline"
          action={
            <Link
              to="/book"
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <CalendarDays className="size-3.5" /> Book a visit
            </Link>
          }
        />
        {data.records.length === 0 ? (
          <EmptyState
            title="No records yet"
            body="Your consultations, results and prescriptions will appear here."
          />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
            {data.records.map((r: any) => (
              <div key={r._id} className="bg-surface px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border px-2 py-px text-[10px] uppercase tracking-wider text-muted-foreground">
                    {r.recordType}
                  </span>
                  <span className="num text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-foreground">{r.title}</p>
                {r.summary && (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.summary}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {data.prescriptions.length > 0 && (
        <div>
          <SectionHeader eyebrow="Medication" title="Your prescriptions" />
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            {data.prescriptions.map((p: any) => (
              <div key={p._id} className="bg-surface px-5 py-4">
                <p className="text-sm text-foreground">{p.medication}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {p.dosage} · {p.frequency} · {p.duration}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div className="grid place-items-center gap-3 py-24 text-muted-foreground">
      <Loader2 className="size-5 animate-spin" />
      <p className="text-xs">{label}</p>
    </div>
  );
}
