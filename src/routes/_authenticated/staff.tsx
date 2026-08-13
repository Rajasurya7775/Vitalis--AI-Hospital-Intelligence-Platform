import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Edit2,
  Loader2,
  Plus,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, SectionHeader, Stat } from "@/components/intelligence-ui";
import { hospital } from "@/lib/api";
import { useIdentity } from "@/lib/identity";

export const Route = createFileRoute("/_authenticated/staff")({
  head: () => ({
    meta: [
      { title: "Staff & Locations — Vitalis" },
      { name: "description", content: "Doctors, specialties and department locations management." },
      { property: "og:title", content: "Staff & Locations — Vitalis" },
      { property: "og:description", content: "Hospital clinician roster and department locations." },
    ],
  }),
  component: StaffAndLocationsPage,
});

type TabType = "doctors" | "departments";

function StaffAndLocationsPage() {
  const { data: identity } = useIdentity();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabType>("doctors");

  // Modals state
  const [addDoctorOpen, setAddDoctorOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<any | null>(null);
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<any | null>(null);

  const { data: staffData, isPending: staffPending } = useQuery({
    queryKey: ["staff"],
    queryFn: hospital.staff,
  });

  const { data: deptsData, isPending: deptsPending } = useQuery({
    queryKey: ["departments"],
    queryFn: hospital.departments,
  });

  const deleteDoctor = useMutation({
    mutationFn: (id: string) => hospital.deleteDoctor(id),
    onSuccess: () => {
      toast.success("Clinician removed");
      qc.invalidateQueries({ queryKey: ["staff"] });
      qc.invalidateQueries({ queryKey: ["doctors"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to delete clinician"),
  });

  const deleteDept = useMutation({
    mutationFn: (id: string) => hospital.deleteDepartment(id),
    onSuccess: () => {
      toast.success("Department removed");
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["staff"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to delete department"),
  });

  if (staffPending || deptsPending || !staffData || !deptsData) {
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  }

  const doctors = staffData.doctors ?? [];
  const departments = deptsData ?? [];
  const isAdmin = identity?.role === "admin";

  const totalCapacity = departments.reduce((acc, d) => acc + (d.dailyCapacity || 0), 0);
  const avgConsult = doctors.length
    ? Math.round(
        doctors.reduce((a, d) => a + Number(d.consultationMinutes ?? 15), 0) / doctors.length,
      )
    : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <SectionHeader
        eyebrow="Roster & Facilities"
        title="Clinical staff & Department locations"
        description="Manage medical personnel, clinical specialties, and operational hospital departments."
        action={
          isAdmin ? (
            <div className="flex items-center gap-2">
              {tab === "doctors" ? (
                <button
                  onClick={() => setAddDoctorOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Plus className="size-4" /> Add clinician
                </button>
              ) : (
                <button
                  onClick={() => setAddDeptOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <Plus className="size-4" /> Add department
                </button>
              )}
            </div>
          ) : null
        }
      />

      {/* Global Stats */}
      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        <Stat label="Total doctors" value={String(doctors.length)} />
        <Stat label="Departments / Locations" value={String(departments.length)} />
        <Stat label="Daily hospital capacity" value={`${totalCapacity} pts`} />
        <Stat label="Avg consult duration" value={doctors.length ? `${avgConsult} min` : "—"} />
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-border">
        <button
          onClick={() => setTab("doctors")}
          className={`flex items-center gap-2 -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === "doctors"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Stethoscope className="size-4" /> Doctors & Clinicians ({doctors.length})
        </button>
        <button
          onClick={() => setTab("departments")}
          className={`flex items-center gap-2 -mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            tab === "departments"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Building2 className="size-4" /> Departments & Locations ({departments.length})
        </button>
      </div>

      {/* Tab: Doctors */}
      {tab === "doctors" && (
        <div>
          {doctors.length === 0 ? (
            <EmptyState title="No clinicians" body="No doctor records exist yet. Use the 'Add clinician' button above." />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {doctors.map((d: any) => (
                <div key={d._id} className="group relative bg-surface px-5 py-4 transition-colors hover:bg-surface-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{d.fullName}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {d.specialty ?? "General"} · {d.department?.name ?? "Unassigned"}
                      </p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                        <button
                          onClick={() => setEditingDoctor(d)}
                          title="Edit Clinician"
                          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Remove ${d.fullName}?`)) {
                              deleteDoctor.mutate(d._id);
                            }
                          }}
                          title="Remove Clinician"
                          className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="num">{d.consultationMinutes ?? 15} min slots</span>
                    <span className="rounded bg-surface-2 px-2 py-0.5 uppercase tracking-wider text-[10px]">
                      {d.department?.code ?? "N/A"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Departments */}
      {tab === "departments" && (
        <div>
          {departments.length === 0 ? (
            <EmptyState title="No departments configured" body="Add departments and hospital locations using the button above." />
          ) : (
            <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {departments.map((dept: any) => {
                const assignedDocs = doctors.filter((doc: any) => doc.department?._id === dept._id || doc.department === dept._id);
                return (
                  <div key={dept._id} className="group relative bg-surface px-5 py-4 transition-colors hover:bg-surface-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                            {dept.code}
                          </span>
                          <p className="text-sm font-medium text-foreground">{dept.name}</p>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Capacity: <span className="num text-foreground">{dept.dailyCapacity}</span> visits/day
                        </p>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                          <button
                            onClick={() => setEditingDept(dept)}
                            title="Edit Department"
                            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete department "${dept.name}"?`)) {
                                deleteDept.mutate(dept._id);
                              }
                            }}
                            title="Delete Department"
                            className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted-foreground">
                      <span>{assignedDocs.length} clinician(s) assigned</span>
                      <span className="text-primary text-[10px] uppercase tracking-wider">Active Location</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Doctor Modal */}
      {addDoctorOpen && (
        <DoctorModal
          departments={departments}
          onClose={() => setAddDoctorOpen(false)}
          onSuccess={() => {
            setAddDoctorOpen(false);
            qc.invalidateQueries({ queryKey: ["staff"] });
            qc.invalidateQueries({ queryKey: ["doctors"] });
          }}
        />
      )}

      {/* Edit Doctor Modal */}
      {editingDoctor && (
        <DoctorModal
          doctor={editingDoctor}
          departments={departments}
          onClose={() => setEditingDoctor(null)}
          onSuccess={() => {
            setEditingDoctor(null);
            qc.invalidateQueries({ queryKey: ["staff"] });
            qc.invalidateQueries({ queryKey: ["doctors"] });
          }}
        />
      )}

      {/* Add Department Modal */}
      {addDeptOpen && (
        <DepartmentModal
          onClose={() => setAddDeptOpen(false)}
          onSuccess={() => {
            setAddDeptOpen(false);
            qc.invalidateQueries({ queryKey: ["departments"] });
          }}
        />
      )}

      {/* Edit Department Modal */}
      {editingDept && (
        <DepartmentModal
          department={editingDept}
          onClose={() => setEditingDept(null)}
          onSuccess={() => {
            setEditingDept(null);
            qc.invalidateQueries({ queryKey: ["departments"] });
          }}
        />
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-input bg-surface-2 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none";

function DoctorModal({
  doctor,
  departments,
  onClose,
  onSuccess,
}: {
  doctor?: any;
  departments: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [fullName, setFullName] = useState(doctor?.fullName ?? "");
  const [specialty, setSpecialty] = useState(doctor?.specialty ?? "General Medicine");
  const [departmentId, setDepartmentId] = useState(doctor?.department?._id || doctor?.department || departments[0]?._id || "");
  const [consultationMinutes, setConsultationMinutes] = useState(doctor?.consultationMinutes ?? 15);

  const save = useMutation({
    mutationFn: async () => {
      if (doctor) {
        await hospital.updateDoctor(doctor._id, {
          fullName,
          specialty,
          department: departmentId,
          consultationMinutes: Number(consultationMinutes),
        });
      } else {
        await hospital.createDoctor({
          fullName,
          specialty,
          department: departmentId,
          consultationMinutes: Number(consultationMinutes),
        });
      }
    },
    onSuccess: () => {
      toast.success(doctor ? "Clinician updated" : "Clinician added");
      onSuccess();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
        <h3 className="text-lg font-medium text-foreground">
          {doctor ? "Edit Clinician" : "Add New Clinician"}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {doctor ? "Update clinician details and assigned department." : "Register a new doctor into the hospital roster."}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Dr. Maya Patel"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Specialty</label>
            <input
              required
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g. Cardiology, Orthopaedics"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Department / Location</label>
            <select
              required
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
            <label className="block text-xs text-muted-foreground mb-1">Consultation Time (Minutes)</label>
            <input
              required
              type="number"
              min={5}
              max={120}
              value={consultationMinutes}
              onChange={(e) => setConsultationMinutes(Number(e.target.value))}
              className={inputCls}
            />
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
              {save.isPending && <Loader2 className="size-4 animate-spin" />}
              {doctor ? "Save changes" : "Create clinician"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DepartmentModal({
  department,
  onClose,
  onSuccess,
}: {
  department?: any;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState(department?.name ?? "");
  const [code, setCode] = useState(department?.code ?? "");
  const [dailyCapacity, setDailyCapacity] = useState(department?.dailyCapacity ?? 60);

  const save = useMutation({
    mutationFn: async () => {
      if (department) {
        await hospital.updateDepartment(department._id, {
          name,
          code: code.toUpperCase().trim(),
          dailyCapacity: Number(dailyCapacity),
        });
      } else {
        await hospital.createDepartment({
          name,
          code: code.toUpperCase().trim(),
          dailyCapacity: Number(dailyCapacity),
        });
      }
    },
    onSuccess: () => {
      toast.success(department ? "Department updated" : "Department created");
      onSuccess();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
        <h3 className="text-lg font-medium text-foreground">
          {department ? "Edit Department / Location" : "Add New Department / Location"}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Configure clinical facilities, department codes, and daily consultation capacity.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Department Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Radiology & Nuclear Imaging"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Unique Code (2-6 letters)</label>
            <input
              required
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. RAD, ONC, NEU"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs text-muted-foreground mb-1">Daily Patient Capacity</label>
            <input
              required
              type="number"
              min={5}
              max={1000}
              value={dailyCapacity}
              onChange={(e) => setDailyCapacity(Number(e.target.value))}
              className={inputCls}
            />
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
              {save.isPending && <Loader2 className="size-4 animate-spin" />}
              {department ? "Save changes" : "Create department"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

