import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, NarrativeText, SectionHeader, Stat } from "@/components/intelligence-ui";
import { hospital, intelligence, useIdentity } from "@/lib/api";

export const Route = createFileRoute("/_authenticated/patients/$patientId")({
  head: () => ({
    meta: [
      { title: "Patient record — Vitalis" },
      { name: "description", content: "Patient timeline, observations, prescriptions and AI context summary." },
      { property: "og:title", content: "Patient record — Vitalis" },
      { property: "og:description", content: "Full clinical timeline for a hospital patient." },
    ],
  }),
  component: PatientDetail,
});

function PatientDetail() {
  const { patientId } = useParams({ from: "/_authenticated/patients/$patientId" });
  const { data: identity } = useIdentity();
  const qc = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: ["patient", patientId],
    queryFn: async () => {
      const out = await hospital.patient(patientId);
      return {
        patient: out.patient,
        records: out.records ?? [],
        rx: out.prescriptions ?? [],
        vitals: out.vitals ?? [],
        appts: out.appointments ?? [],
      };
    },
  });

  const context = useMutation({
    mutationFn: () => intelligence.patientContext(patientId),
  });

  if (isPending)
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  if (!data?.patient)
    return <EmptyState title="Record unavailable" body="This patient record could not be loaded." />;

  const p = data.patient;
  const isDoctor = identity?.role === "doctor" || identity?.role === "admin";
  const canRecordVitals = isDoctor;
  const invalidate = () => qc.invalidateQueries({ queryKey: ["patient", patientId] });

  return (
    <div className="space-y-8">
      <Link
        to="/patients"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> All patients
      </Link>

      <SectionHeader
        eyebrow={p.mrn}
        title={p.fullName}
        description={[p.gender, p.bloodGroup, p.dob ? `DOB ${new Date(p.dob).toLocaleDateString()}` : null, p.phone]
          .filter(Boolean)
          .join(" · ")}
        action={
          isDoctor ? (
            <button
              onClick={() => context.mutate()}
              disabled={context.isPending}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3.5 py-2 text-sm transition-colors hover:bg-accent disabled:opacity-60"
            >
              {context.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5 text-primary" />
              )}
              AI context summary
            </button>
          ) : null
        }
      />

      {context.data && (
        <div className="rounded-lg border border-border bg-surface p-5">
          <p className="eyebrow">Clinical context summary</p>
          <NarrativeText text={context.data.text} />
          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Organisational summary of the existing record only. It does not diagnose, assess risk or
            recommend treatment.
          </p>
        </div>
      )}

      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        <Stat label="Appointments" value={String(data.appts.length)} />
        <Stat label="Record entries" value={String(data.records.length)} />
        <Stat label="Prescriptions" value={String(data.rx.length)} />
        <Stat label="Observations" value={String(data.vitals.length)} />
      </div>

      {isDoctor && (
        <div className="grid gap-6 lg:grid-cols-2">
          {isDoctor && <ConsultForm patientId={patientId} onDone={invalidate} />}
          {canRecordVitals && <VitalsForm patientId={patientId} onDone={invalidate} />}
        </div>
      )}

      <div>
        <SectionHeader eyebrow="Timeline" title="Clinical record" />
        {data.records.length === 0 ? (
          <EmptyState title="No entries" body="No clinical records exist for this patient yet." />
        ) : (
          <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
            {data.records.map((r: any) => (
              <RecordCard key={r._id} record={r} vitals={data.vitals[0]} />
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <SectionHeader eyebrow="Medication" title="Prescriptions" />
          {data.rx.length === 0 ? (
            <EmptyState title="None recorded" body="No prescriptions on file." />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
              {data.rx.map((r: any) => (
                <div key={r._id} className="bg-surface px-5 py-3">
                  <p className="text-sm font-medium text-foreground">{r.medication}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[r.dosage, r.frequency, r.duration].filter(Boolean).join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <SectionHeader eyebrow="Bedside" title="Observations" />
          {data.vitals.length === 0 ? (
            <EmptyState title="None recorded" body="No vitals recorded for this patient." />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border">
              {data.vitals.map((v: any) => (
                <div key={v._id} className="bg-surface px-5 py-3">
                  <p className="num text-sm text-foreground">
                    {v.heartRate ?? "—"} bpm · {v.systolic ?? "—"}/{v.diastolic ?? "—"} · SpO₂{" "}
                    {v.spo2 ?? "—"}% · {v.temperatureC ?? "—"}°C
                  </p>
                  <p className="num mt-0.5 text-xs text-muted-foreground">
                    {new Date(v.recordedAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function RecordCard({ record, vitals }: { record: any; vitals?: any }) {
  const [explainOpen, setExplainOpen] = useState(false);
  const explainer = useMutation({
    mutationFn: () =>
      intelligence.patientExplain({
        recordTitle: record.title,
        recordSummary: record.summary,
        recordType: record.recordType,
        vitals,
      }),
  });

  return (
    <div className="bg-surface px-5 py-4 transition-colors hover:bg-surface-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-border px-2 py-px text-[10px] uppercase tracking-wider text-muted-foreground">
            {record.recordType}
          </span>
          <span className="num text-xs text-muted-foreground">
            {new Date(record.createdAt).toLocaleString()}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setExplainOpen((v) => !v);
            if (!explainer.data && !explainer.isPending) explainer.mutate();
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-primary hover:bg-primary/10 transition-colors"
        >
          <Sparkles className="size-3" />
          {explainOpen ? "Hide explanation" : "Explain in plain English"}
        </button>
      </div>

      <p className="mt-1.5 text-sm font-medium text-foreground">{record.title}</p>
      {record.summary && (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
          {record.summary}
        </p>
      )}

      {explainOpen && (
        <div className="mt-3 rounded-md border border-primary/20 bg-primary/5 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Sparkles className="size-3.5" /> Plain-Language Patient Guide
          </p>
          {explainer.isPending ? (
            <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Translating medical terminology...
            </div>
          ) : explainer.data ? (
            <NarrativeText text={explainer.data.text} />
          ) : null}
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none";

function ConsultForm({ patientId, onDone }: { patientId: string; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [recordType, setRecordType] = useState("consultation");
  const [medication, setMedication] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("");
  const [duration, setDuration] = useState("");

  // AI Co-Pilot
  const copilot = useMutation({
    mutationFn: () =>
      intelligence.clinicalCopilot({
        roughNotes: summary || title,
        newPrescription: medication ? `${medication} ${dosage} ${frequency}` : undefined,
      }),
    onSuccess: (res) => {
      if (res.soap) {
        const formattedSoap = `SUBJECTIVE:\n${res.soap.subjective}\n\nOBJECTIVE:\n${res.soap.objective}\n\nASSESSMENT:\n${res.soap.assessment}\n\nPLAN:\n${res.soap.plan}`;
        setSummary(formattedSoap);
      }
      if (res.medicationSafety) {
        toast.info(
          `Safety Check: ${res.medicationSafety.status.toUpperCase()} — ${res.medicationSafety.interactionNotes}`,
        );
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "AI Co-pilot failed"),
  });

  const save = useMutation({
    mutationFn: async () => {
      await hospital.createRecord({
        patient: patientId,
        recordType,
        title,
        summary: summary || undefined,
      });
      if (medication.trim()) {
        await hospital.createPrescription({
          patient: patientId,
          medication,
          dosage,
          frequency,
          duration,
        });
      }
    },
    onSuccess: () => {
      toast.success("Record saved");
      setTitle("");
      setSummary("");
      setMedication("");
      setDosage("");
      setFrequency("");
      setDuration("");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save"),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-lg border border-border bg-surface p-5"
    >
      <div className="flex items-center justify-between">
        <p className="eyebrow">Record a consultation</p>
        <button
          type="button"
          onClick={() => copilot.mutate()}
          disabled={copilot.isPending || (!title && !summary)}
          className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-40 transition-colors"
        >
          {copilot.isPending ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />}
          AI SOAP Co-Pilot
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <select value={recordType} onChange={(e) => setRecordType(e.target.value)} className={inputCls}>
          {["consultation", "investigation", "follow_up", "admission", "discharge"].map((t) => (
            <option key={t} value={t}>
              {t.replace("_", " ")}
            </option>
          ))}
        </select>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={140}
          placeholder="Title / Chief Complaint"
          className={inputCls}
        />
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          maxLength={3000}
          rows={5}
          placeholder="Clinical summary or type rough notes and click 'AI SOAP Co-Pilot' above..."
          className={inputCls}
        />
        <p className="eyebrow pt-1">Optional prescription</p>
        <input
          value={medication}
          onChange={(e) => setMedication(e.target.value)}
          maxLength={120}
          placeholder="Medication (e.g. Amoxicillin 500mg)"
          className={inputCls}
        />
        <div className="grid grid-cols-3 gap-2">
          <input value={dosage} onChange={(e) => setDosage(e.target.value)} placeholder="Dosage (1 tab)" className={inputCls} />
          <input
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            placeholder="Frequency (TID)"
            className={inputCls}
          />
          <input
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Duration (7 days)"
            className={inputCls}
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={save.isPending}
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {save.isPending && <Loader2 className="size-4 animate-spin" />} Save to record
      </button>
    </form>
  );
}

function VitalsForm({ patientId, onDone }: { patientId: string; onDone: () => void }) {
  const [v, setV] = useState({
    temperature_c: "",
    heart_rate: "",
    systolic: "",
    diastolic: "",
    spo2: "",
    respiratory_rate: "",
    notes: "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        patient: patientId,
        temperatureC: num(v.temperature_c),
        heartRate: num(v.heart_rate),
        systolic: num(v.systolic),
        diastolic: num(v.diastolic),
        spo2: num(v.spo2),
        respiratoryRate: num(v.respiratory_rate),
      };
      for (const k of Object.keys(body)) if (body[k] === null) delete body[k];
      await hospital.createVitals(body);
    },
    onSuccess: () => {
      toast.success("Observation recorded");
      setV({
        temperature_c: "",
        heart_rate: "",
        systolic: "",
        diastolic: "",
        spo2: "",
        respiratory_rate: "",
        notes: "",
      });
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save"),
  });

  const field = (key: keyof typeof v, label: string) => (
    <label className="block">
      <span className="mb-1 block text-[11px] text-muted-foreground">{label}</span>
      <input
        value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
        inputMode="decimal"
        className={inputCls}
      />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="rounded-lg border border-border bg-surface p-5"
    >
      <p className="eyebrow">Record observations</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {field("temperature_c", "Temp °C")}
        {field("heart_rate", "Heart rate")}
        {field("spo2", "SpO₂ %")}
        {field("systolic", "Systolic")}
        {field("diastolic", "Diastolic")}
        {field("respiratory_rate", "Resp. rate")}
      </div>
      <textarea
        value={v.notes}
        onChange={(e) => setV({ ...v, notes: e.target.value })}
        rows={2}
        maxLength={500}
        placeholder="Notes"
        className={`${inputCls} mt-3`}
      />
      <button
        type="submit"
        disabled={save.isPending}
        className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {save.isPending && <Loader2 className="size-4 animate-spin" />} Save observation
      </button>
    </form>
  );
}

function num(s: string) {
  const n = Number(s);
  return s.trim() === "" || Number.isNaN(n) ? null : n;
}
