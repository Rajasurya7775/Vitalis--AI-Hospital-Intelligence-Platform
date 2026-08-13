import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Search, UserPlus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, SectionHeader } from "@/components/intelligence-ui";
import { hospital } from "@/lib/api";
import { useIdentity } from "@/lib/identity";

export const Route = createFileRoute("/_authenticated/patients/")({
  head: () => ({
    meta: [
      { title: "Patients — Vitalis" },
      { name: "description", content: "Search and open patient records across the hospital." },
      { property: "og:title", content: "Patients — Vitalis" },
      { property: "og:description", content: "Hospital patient directory and records." },
    ],
  }),
  component: PatientsPage,
});

function PatientsPage() {
  const { data: identity } = useIdentity();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);

  const { data, isPending } = useQuery({
    queryKey: ["patients"],
    queryFn: () => hospital.patients(),
  });

  if (isPending)
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );

  const list = (data ?? []).filter(
    (p) =>
      p.fullName.toLowerCase().includes(q.toLowerCase()) ||
      p.mrn.toLowerCase().includes(q.toLowerCase()),
  );

  const isStaff = identity?.role === "admin" || identity?.role === "doctor";

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Records"
        title="Patients"
        description="Open a patient to view their timeline, record observations, prescribe and generate a clinical context summary."
        action={
          isStaff ? (
            <button
              onClick={() => setRegisterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <UserPlus className="size-4" /> Register patient
            </button>
          ) : null
        }
      />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or MRN"
          className="w-full rounded-md border border-input bg-surface py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
        />
      </div>

      {list.length === 0 ? (
        <EmptyState title="No patients found" body="Try a different name or MRN, or register a new patient." />
      ) : (
        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Link
              key={p._id}
              to="/patients/$patientId"
              params={{ patientId: p._id }}
              className="bg-surface px-5 py-4 transition-colors hover:bg-surface-2"
            >
              <p className="text-sm font-medium text-foreground">{p.fullName}</p>
              <p className="num mt-0.5 text-xs text-primary font-mono">{p.mrn}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {[p.gender, p.bloodGroup, p.dob ? `DOB ${new Date(p.dob).toLocaleDateString()}` : null, p.phone]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Register Patient Modal */}
      {registerOpen && (
        <RegisterPatientModal
          onClose={() => setRegisterOpen(false)}
          onSuccess={() => {
            setRegisterOpen(false);
            qc.invalidateQueries({ queryKey: ["patients"] });
          }}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none";

function RegisterPatientModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other">("female");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [phone, setPhone] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      await hospital.createPatient({
        fullName: fullName.trim(),
        dob: dob || undefined,
        gender,
        bloodGroup,
        phone: phone.trim() || undefined,
      });
    },
    onSuccess: () => {
      toast.success("Patient registered with new MRN");
      onSuccess();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Registration failed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-xl">
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
        <h3 className="text-lg font-medium text-foreground">Register Inpatient / Walk-in Patient</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Generates a unique Medical Record Number (MRN) and initializes the patient clinical record.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Full Legal Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Aravind Murugan"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value as any)} className={inputCls}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Blood Group</label>
              <select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className={inputCls}>
                {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Contact Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className={inputCls}
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={save.isPending}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {save.isPending && <Loader2 className="size-4 animate-spin" />} Register patient
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

