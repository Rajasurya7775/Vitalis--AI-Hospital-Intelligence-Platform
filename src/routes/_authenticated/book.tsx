import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, SectionHeader } from "@/components/intelligence-ui";
import { hospital, intelligence, type TriageResponse } from "@/lib/api";
import { useIdentity } from "@/lib/identity";

export const Route = createFileRoute("/_authenticated/book")({
  head: () => ({
    meta: [
      { title: "Book a visit — Vitalis" },
      { name: "description", content: "Book a hospital appointment with clinician guidance and AI triage." },
      { property: "og:title", content: "Book a visit — Vitalis" },
      { property: "og:description", content: "Choose a department, clinician and time with AI symptom analysis." },
    ],
  }),
  component: BookPage,
});

function BookPage() {
  const { data: identity } = useIdentity();
  const navigate = useNavigate();
  const [departmentId, setDepartmentId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [when, setWhen] = useState("");
  const [reason, setReason] = useState("");

  // AI Triage state
  const [triagePrompt, setTriagePrompt] = useState("");
  const [triageResult, setTriageResult] = useState<TriageResponse | null>(null);

  const { data } = useQuery({
    queryKey: ["book-options"],
    queryFn: async () => {
      const [depts, docs] = await Promise.all([hospital.departments(), hospital.doctors()]);
      return { depts, docs };
    },
  });

  const triageMutation = useMutation({
    mutationFn: (symptoms: string) => intelligence.triage({ symptoms }),
    onSuccess: (res) => {
      setTriageResult(res);
      // Auto-match department if found
      if (res.recommendedDepartment && data?.depts) {
        const matched = data.depts.find(
          (d: any) =>
            d.name.toLowerCase().includes(res.recommendedDepartment.toLowerCase()) ||
            res.recommendedDepartment.toLowerCase().includes(d.name.toLowerCase()),
        );
        if (matched) {
          setDepartmentId(matched._id);
        }
      }
      if (!reason) {
        setReason(triagePrompt.trim());
      }
      toast.success("AI Triage assessment completed");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Triage service unavailable"),
  });

  const book = useMutation({
    mutationFn: async () => {
      if (!identity?.patient?._id) throw new Error("No patient record linked to this account.");
      if (!when) throw new Error("Please select a date and time");

      await hospital.createAppointment({
        patient: identity.patient._id,
        ...(doctorId ? { doctor: doctorId } : {}),
        ...(departmentId ? { department: departmentId } : {}),
        scheduledAt: new Date(when).toISOString(),
        reason: reason.trim().slice(0, 300),
      });
    },
    onSuccess: () => {
      toast.success("Appointment booked successfully");
      navigate({ to: "/dashboard" });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Booking failed"),
  });

  if (identity && !identity.patient)
    return (
      <EmptyState
        title="No patient record linked"
        body="This account is not linked to a patient record, so appointments cannot be booked from here."
      />
    );

  const docs = (data?.docs ?? []).filter(
    (d: any) => !departmentId || String(d.department?._id ?? "") === departmentId,
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SectionHeader
        eyebrow="Patient Portal"
        title="Book a visit"
        description="Describe your symptoms for instant AI department matching, or select your preferred clinician and time."
      />

      {/* AI Symptom Triage Box */}
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-5">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">AI Symptom Triage & Department Guide</h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Unsure which specialist to see? Describe what you're experiencing and Gemini AI will assess urgency and recommend the right department.
        </p>

        <div className="mt-3 flex gap-2">
          <input
            value={triagePrompt}
            onChange={(e) => setTriagePrompt(e.target.value)}
            placeholder="e.g. Sharp pain in left knee after running, swelling for 2 days"
            className="flex-1 rounded-md border border-input bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
          />
          <button
            type="button"
            disabled={triageMutation.isPending || !triagePrompt.trim()}
            onClick={() => triageMutation.mutate(triagePrompt.trim())}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {triageMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Sparkles className="size-3.5" />
            )}
            Analyze
          </button>
        </div>

        {triageResult && (
          <div className="mt-4 rounded-md border border-border bg-surface p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                {triageResult.urgency === "emergency" ? (
                  <AlertTriangle className="size-3.5 text-danger" />
                ) : (
                  <CheckCircle2 className="size-3.5 text-primary" />
                )}
                Urgency: <span className="uppercase text-primary font-bold">{triageResult.urgency}</span>
              </span>
              <span className="rounded bg-surface-2 px-2 py-0.5 font-medium text-muted-foreground">
                Recommended: {triageResult.recommendedDepartment}
              </span>
            </div>

            <p className="text-muted-foreground leading-relaxed">{triageResult.summary}</p>

            {triageResult.preliminaryGuidance?.length > 0 && (
              <div className="border-t border-border pt-2">
                <span className="font-semibold text-foreground">Preparation Guidance:</span>
                <ul className="list-disc list-inside mt-1 text-muted-foreground space-y-0.5">
                  {triageResult.preliminaryGuidance.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Appointment Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          book.mutate();
        }}
        className="space-y-4 rounded-lg border border-border bg-surface p-5"
      >
        <Field label="Department / Location">
          <select
            required
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setDoctorId("");
            }}
            className={inputCls}
          >
            <option value="">Select a department</option>
            {(data?.depts ?? []).map((d: any) => (
              <option key={d._id} value={d._id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </Field>

        <Field label="Clinician">
          <select
            required
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            className={inputCls}
          >
            <option value="">Select a clinician</option>
            {docs.map((d: any) => (
              <option key={d._id} value={d._id}>
                {d.fullName} · {d.specialty} ({d.consultationMinutes ?? 15} mins)
              </option>
            ))}
          </select>
        </Field>

        <Field label="Preferred Date and Time">
          <input
            required
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Reason for Visit / Symptoms">
          <textarea
            required
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe your symptoms or reason for consulting the doctor"
            className={inputCls}
          />
        </Field>

        <button
          type="submit"
          disabled={book.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {book.isPending && <Loader2 className="size-4 animate-spin" />} Confirm booking
        </button>
      </form>
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-surface-2 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

