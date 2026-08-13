import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BedDouble,
  Brain,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { logout, useIdentity, type Role } from "@/lib/identity";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/notification-bell";

type NavItem = { to: string; label: string; icon: typeof Activity; roles: Role[] };

const NAV: NavItem[] = [
  {
    to: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    roles: ["admin", "doctor", "patient"],
  },
  { to: "/intelligence", label: "Intelligence", icon: Brain, roles: ["admin"] },
  { to: "/patients", label: "Patients", icon: Users, roles: ["admin", "doctor"] },
  {
    to: "/appointments",
    label: "Appointments",
    icon: CalendarDays,
    roles: ["admin", "doctor", "patient"],
  },
  { to: "/beds", label: "Beds & wards", icon: BedDouble, roles: ["admin"] },
  { to: "/staff", label: "Clinical staff", icon: Stethoscope, roles: ["admin"] },
  { to: "/book", label: "Book a visit", icon: CalendarDays, roles: ["patient"] },
];

const ROLE_LABEL: Record<Role, string> = {
  admin: "Operations",
  doctor: "Clinician",
  patient: "Patient",
};

export function AppShell({ children }: { children: ReactNode }) {
  const { data: identity } = useIdentity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = identity?.role ?? "patient";
  const items = NAV.filter((i) => i.roles.includes(role));

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    logout();
    navigate({ to: "/auth", replace: true });
  }

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = pathname === item.to || pathname.startsWith(item.to + "/");
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <item.icon className={cn("size-4", active && "text-primary")} strokeWidth={1.75} />
            <span>{item.label}</span>
            {active && <span className="ml-auto h-4 w-px bg-primary" />}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex">
        <BrandMark />
        <div className="flex-1 overflow-y-auto px-3 py-4">{nav}</div>
        <SidebarFooter
          name={identity?.displayName ?? ""}
          role={role}
          email={identity?.email ?? ""}
          onSignOut={signOut}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex h-full w-64 flex-col border-r border-border bg-sidebar">
            <BrandMark />
            <div className="flex-1 overflow-y-auto px-3 py-4">{nav}</div>
            <SidebarFooter
              name={identity?.displayName ?? ""}
              role={role}
              email={identity?.email ?? ""}
              onSignOut={signOut}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <button
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
          <div className="flex items-center gap-2 text-sm">
            <span className="size-1.5 rounded-full bg-primary live-dot" />
            <span className="text-muted-foreground">Meridian General Hospital</span>
            <span className="hidden text-border-strong sm:inline">/</span>
            <span className="hidden text-foreground sm:inline">{ROLE_LABEL[role]} workspace</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground md:inline">
              Fictional demo data
            </span>
            <NotificationBell role={role} />
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}

function BrandMark() {
  return (
    <Link to="/dashboard" className="flex h-14 items-center gap-2.5 border-b border-border px-5">
      <span className="grid size-6 place-items-center rounded-[5px] bg-primary text-primary-foreground">
        <Activity className="size-3.5" strokeWidth={2.5} />
      </span>
      <span className="font-display text-lg tracking-tight">Vitalis</span>
    </Link>
  );
}

function SidebarFooter({
  name,
  role,
  email,
  onSignOut,
}: {
  name: string;
  role: Role;
  email: string;
  onSignOut: () => void;
}) {
  return (
    <div className="border-t border-border p-3">
      <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-xs text-foreground">
          {(name || email || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-foreground">{name || email}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {ROLE_LABEL[role]}
          </span>
        </span>
      </div>
      <button
        onClick={onSignOut}
        className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <LogOut className="size-4" strokeWidth={1.75} />
        Sign out
      </button>
    </div>
  );
}

/** Standard page frame — edge-to-edge, minimal side gutters. */
export function Page({
  title,
  eyebrow,
  description,
  actions,
  children,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-3xl leading-none sm:text-[2.1rem]">{title}</h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
