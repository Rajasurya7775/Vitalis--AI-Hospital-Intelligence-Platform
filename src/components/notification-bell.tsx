import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useState } from "react";

import { hospital, intelligence } from "@/lib/api";
import type { Role } from "@/lib/identity";
import { cn } from "@/lib/utils";

const KIND_STYLES: Record<string, string> = {
  alert: "bg-destructive",
  warning: "bg-warning",
  info: "bg-primary",
};

export function NotificationBell({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  // Notifications are derived live: staff get operational anomalies and care gaps;
  // patients get their scheduled visits and prescription reminders.
  const { data: staffData } = useQuery({
    queryKey: ["notifications", "staff"],
    enabled: role !== "patient",
    queryFn: intelligence.snapshot,
  });

  const { data: patientAppts } = useQuery({
    queryKey: ["notifications", "patient"],
    enabled: role === "patient",
    queryFn: hospital.appointments,
  });

  const items =
    role === "patient"
      ? (patientAppts ?? []).map((a: any, i: number) => ({
          id: `appt-${a._id || i}`,
          kind: a.status === "scheduled" ? "info" : "warning",
          title: `Appointment ${a.status.toUpperCase()}`,
          body: `${a.doctor?.fullName ?? "Clinician"} · ${new Date(a.scheduledAt).toLocaleString()}`,
          read: false,
        }))
      : [
          ...(staffData?.anomalies ?? []).map((a: any, i: number) => ({
            id: `anomaly-${i}`,
            kind: a.severity === "critical" ? "alert" : "warning",
            title: a.title as string,
            body: (a.observation ?? a.evidence?.summary ?? "") as string,
            read: false,
          })),
          ...(staffData?.gaps ?? []).slice(0, 5).map((g: any, i: number) => ({
            id: `gap-${i}`,
            kind: "info",
            title: `Care gap · ${g.scope}`,
            body: (g.observation ?? "") as string,
            read: false,
          })),
        ].slice(0, 12);
  const unread = items.length;

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen((v) => !v);
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
        }}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className="size-4" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary" />
        )}
      </button>

      {open && (
        <>
          <button
            className="fixed inset-0 z-40 cursor-default"
            aria-hidden
            onClick={() => setOpen(false)}
          />
          <div className="panel absolute right-0 z-50 mt-2 w-80 overflow-hidden shadow-2xl">
            <div className="hairline flex items-center justify-between px-4 py-3">
              <span className="eyebrow">Notifications</span>
              <span className="num text-[11px] text-muted-foreground">{items.length}</span>
            </div>
            <ul className="max-h-80 divide-y divide-border overflow-y-auto">
              {items.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                  Nothing needs your attention.
                </li>
              )}
              {items.map((n) => (
                <li key={n.id} className="flex gap-3 px-4 py-3">
                  <span
                    className={cn(
                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                      KIND_STYLES[n.kind] ?? "bg-muted-foreground",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">{n.title}</p>
                    {n.body && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {n.body}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
