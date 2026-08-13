import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, SectionHeader, Stat } from "@/components/intelligence-ui";
import { hospital } from "@/lib/api";
import { useIdentity } from "@/lib/identity";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({
    meta: [
      { title: "Appointments — Vitalis" },
      { name: "description", content: "Hospital appointment schedule across departments and clinicians." },
      { property: "og:title", content: "Appointments — Vitalis" },
      { property: "og:description", content: "Manage the hospital appointment schedule." },
    ],
  }),
  component: AppointmentsPage,
});

const STATUSES = ["scheduled", "completed", "cancelled", "no_show"] as const;

function AppointmentsPage() {
  const { data: identity } = useIdentity();
  const qc = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: ["appointments"],
    queryFn: hospital.appointments,
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      hospital.updateAppointment(id, status),
    onSuccess: () => {
      toast.success("Appointment updated");
      qc.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  if (isPending)
    return (
      <div className="grid place-items-center py-24 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );

  const list = data ?? [];
  const canEdit = identity?.role === "admin" || identity?.role === "doctor";

  return (
    <div className="space-y-6">
      <SectionHeader eyebrow="Schedule" title="Appointments" />

      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        {STATUSES.map((s) => (
          <Stat
            key={s}
            label={s.replace("_", " ")}
            value={String(list.filter((a) => a.status === s).length)}
          />
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState title="Nothing scheduled" body="No appointments exist yet." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                {["When", "Patient", "Clinician", "Department", "Reason", "Status"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a._id} className="border-t border-border bg-surface">
                  <td className="num whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                    {new Date(a.scheduledAt).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-2.5 text-foreground">{a.patient?.fullName ?? "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{a.doctor?.fullName ?? "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{a.department?.name ?? "—"}</td>
                  <td className="max-w-[240px] truncate px-4 py-2.5 text-muted-foreground">
                    {a.reason ?? "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    {canEdit ? (
                      <select
                        value={a.status}
                        onChange={(e) => update.mutate({ id: a._id, status: e.target.value })}
                        className="rounded-md border border-input bg-surface-2 px-2 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace("_", " ")}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs text-muted-foreground">{a.status}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
