import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BedDouble,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, SectionHeader, Stat } from "@/components/intelligence-ui";
import { hospital } from "@/lib/api";
import { useIdentity } from "@/lib/identity";

export const Route = createFileRoute("/_authenticated/beds")({
  head: () => ({
    meta: [
      { title: "Beds & Wards — Vitalis" },
      { name: "description", content: "Live bed occupancy, ward allocation, and inpatient bed management." },
      { property: "og:title", content: "Beds & Wards — Vitalis" },
      { property: "og:description", content: "Ward-level bed occupancy and availability." },
    ],
  }),
  component: BedsPage,
});

function BedsPage() {
  const { data: identity } = useIdentity();
  const qc = useQueryClient();
  const [addBedOpen, setAddBedOpen] = useState(false);
  const [selectedBed, setSelectedBed] = useState<any | null>(null);

  const { data: bedsData, isPending } = useQuery({
    queryKey: ["beds"],
    queryFn: hospital.beds,
  });

  const { data: deptsData } = useQuery({
    queryKey: ["departments"],
    queryFn: hospital.departments,
  });

  const { data: patientsData } = useQuery({
    queryKey: ["patients"],
    queryFn: () => hospital.patients(),
  });

  const deleteBedMutation = useMutation({
    mutationFn: (id: string) => hospital.deleteBed(id),
    onSuccess: () => {
      toast.success("Bed deleted");
      setSelectedBed(null);
      qc.invalidateQueries({ queryKey: ["beds"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to delete bed"),
  });

  if (isPending)
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );

  const beds = bedsData ?? [];
  const departments = deptsData ?? [];
  const patients = patientsData ?? [];
  const wards = [...new Set(beds.map((b) => b.ward as string))];
  const isStaff = identity?.role === "admin" || identity?.role === "doctor";
  const isAdmin = identity?.role === "admin";

  const occupiedCount = beds.filter((b) => b.status === "occupied").length;
  const availableCount = beds.filter((b) => b.status === "available").length;
  const cleaningCount = beds.filter((b) => b.status === "cleaning").length;

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow="Inpatient Capacity"
        title="Beds & Wards Matrix"
        description="Monitor real-time ward census, allocate inpatient beds to admitted patients, and manage hospital capacity."
        action={
          isStaff ? (
            <button
              onClick={() => setAddBedOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Plus className="size-4" /> Add bed
            </button>
          ) : null
        }
      />

      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        <Stat label="Total beds" value={String(beds.length)} />
        <Stat label="Occupied" value={String(occupiedCount)} tone="warn" sub={`${cleaningCount} cleaning`} />
        <Stat label="Available" value={String(availableCount)} tone="good" />
        <Stat
          label="Occupancy rate"
          value={beds.length ? `${Math.round((occupiedCount / beds.length) * 100)}%` : "0%"}
          tone={occupiedCount / (beds.length || 1) >= 0.85 ? "danger" : "default"}
        />
      </div>

      {beds.length === 0 ? (
        <EmptyState title="No beds configured" body="No ward capacity has been recorded. Click 'Add bed' to get started." />
      ) : (
        wards.map((w) => {
          const wardBeds = beds.filter((b) => b.ward === w);
          return (
            <div key={w} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-foreground flex items-center gap-2">
                  <BedDouble className="size-4 text-primary" /> {w}
                </h3>
                <span className="text-xs text-muted-foreground">
                  {wardBeds.filter((b) => b.status === "occupied").length}/{wardBeds.length} occupied
                </span>
              </div>
              <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
                {wardBeds.map((b) => (
                  <button
                    key={b._id}
                    onClick={() => isStaff && setSelectedBed(b)}
                    className="bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-2 focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-sm font-medium text-foreground">{b.bedNumber}</span>
                      <span
                        className={
                          b.status === "occupied"
                            ? "size-2 rounded-full bg-warn"
                            : b.status === "available"
                              ? "size-2 rounded-full bg-primary"
                              : "size-2 rounded-full bg-muted-foreground animate-pulse"
                        }
                        title={`Status: ${b.status}`}
                      />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {b.patient?.fullName ? (
                        <span className="text-foreground font-medium">{b.patient.fullName}</span>
                      ) : (
                        <span className="capitalize">{b.status}</span>
                      )}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Room {b.room}</span>
                      <span className="uppercase tracking-wider text-[10px]">{b.department?.code ?? "GEN"}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })
      )}

      {/* Add Bed Modal */}
      {addBedOpen && (
        <AddBedModal
          departments={departments}
          existingWards={wards}
          onClose={() => setAddBedOpen(false)}
          onSuccess={() => {
            setAddBedOpen(false);
            qc.invalidateQueries({ queryKey: ["beds"] });
          }}
        />
      )}

      {/* Bed Detail / Assignment Modal */}
      {selectedBed && (
        <BedDetailModal
          bed={selectedBed}
          patients={patients}
          isAdmin={isAdmin}
          onClose={() => setSelectedBed(null)}
          onDelete={() => deleteBedMutation.mutate(selectedBed._id)}
          onSuccess={() => {
            setSelectedBed(null);
            qc.invalidateQueries({ queryKey: ["beds"] });
          }}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none";

function AddBedModal({
  departments,
  existingWards,
  onClose,
  onSuccess,
}: {
  departments: any[];
  existingWards: string[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [bedNumber, setBedNumber] = useState("");
  const [room, setRoom] = useState("");
  const [ward, setWard] = useState(existingWards[0] || "General Ward");
  const [customWard, setCustomWard] = useState("");
  const [departmentId, setDepartmentId] = useState(departments[0]?._id || "");
  const [status, setStatus] = useState("available");

  const save = useMutation({
    mutationFn: async () => {
      const finalWard = ward === "__custom__" ? customWard.trim() : ward;
      if (!finalWard) throw new Error("Please specify a ward name");

      await hospital.createBed({
        bedNumber: bedNumber.trim(),
        room: room.trim(),
        ward: finalWard,
        department: departmentId || undefined,
        status,
      });
    },
    onSuccess: () => {
      toast.success("Bed added to ward");
      onSuccess();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to create bed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-xl">
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
        <h3 className="text-lg font-medium text-foreground">Add Inpatient Bed</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Register a bed under a specific ward and clinical department.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Bed Number</label>
              <input
                required
                value={bedNumber}
                onChange={(e) => setBedNumber(e.target.value)}
                placeholder="e.g. B-104"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Room Number</label>
              <input
                required
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g. 104"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Ward / Unit</label>
            <select
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              className={inputCls}
            >
              {existingWards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
              <option value="__custom__">+ Create New Ward</option>
            </select>
          </div>

          {ward === "__custom__" && (
            <div>
              <label className="block text-xs text-muted-foreground mb-1">New Ward Name</label>
              <input
                required
                value={customWard}
                onChange={(e) => setCustomWard(e.target.value)}
                placeholder="e.g. Intensive Cardiac Unit (ICU)"
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={inputCls}
            >
              {departments.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Initial Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
              <option value="available">Available</option>
              <option value="occupied">Occupied</option>
              <option value="cleaning">Cleaning / Maintenance</option>
            </select>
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
              {save.isPending && <Loader2 className="size-4 animate-spin" />} Add bed
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BedDetailModal({
  bed,
  patients,
  isAdmin,
  onClose,
  onDelete,
  onSuccess,
}: {
  bed: any;
  patients: any[];
  isAdmin: boolean;
  onClose: () => void;
  onDelete: () => void;
  onSuccess: () => void;
}) {
  const [status, setStatus] = useState(bed.status);
  const [patientId, setPatientId] = useState(bed.patient?._id || bed.patient || "");

  const update = useMutation({
    mutationFn: async () => {
      await hospital.updateBed(bed._id, {
        status,
        patient: status === "occupied" ? patientId || null : null,
      });
    },
    onSuccess: () => {
      toast.success("Bed status updated");
      onSuccess();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-xl">
        <button onClick={onClose} className="absolute right-4 top-4 text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-2">
          <span className="font-mono text-base font-semibold text-primary">{bed.bedNumber}</span>
          <span className="text-xs text-muted-foreground">· Room {bed.room} · {bed.ward}</span>
        </div>
        <h3 className="mt-1 text-lg font-medium text-foreground">Bed Allocation & Status</h3>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Status</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "available", label: "Available" },
                { id: "occupied", label: "Occupied" },
                { id: "cleaning", label: "Cleaning" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatus(s.id)}
                  className={`rounded-md border py-2 text-xs font-medium transition-colors ${
                    status === s.id
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {status === "occupied" && (
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Assigned Patient</label>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className={inputCls}
              >
                <option value="">Select an admitted patient</option>
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.fullName} ({p.mrn})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Are you sure you want to delete Bed ${bed.bedNumber}?`)) {
                    onDelete();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs text-danger hover:bg-danger/10"
              >
                <Trash2 className="size-3.5" /> Delete bed
              </button>
            ) : <span />}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => update.mutate()}
                disabled={update.isPending}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {update.isPending && <Loader2 className="size-3.5 animate-spin" />} Save changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

