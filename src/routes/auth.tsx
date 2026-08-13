import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Activity, Eye, EyeOff, Loader2, Shield, User as UserIcon, Stethoscope } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getToken, login, logout, signup } from "@/lib/api";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [{ title: "Authentication — Vitalis Smart Hospital" }],
  }),
  beforeLoad: () => {
    const token = getToken();
    if (token) {
      try {
        const raw = token.split(".")[1];
        if (raw) {
          const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
          const json = decodeURIComponent(
            atob(b64)
              .split("")
              .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
              .join(""),
          );
          const payload = JSON.parse(json);
          if (!payload.exp || payload.exp * 1000 < Date.now()) {
            logout();
          }
        }
      } catch {
        logout();
      }
    }
  },
  component: AuthScreen,
});

function AuthScreen() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [role, setRole] = useState<"patient" | "doctor" | "admin">("patient");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (tab === "signup") {
        await signup(fullName, email, password, role);
        toast.success(`Account created as ${role.toUpperCase()} in MongoDB!`);
      } else {
        await login(email, password);
        toast.success("Signed in successfully!");
      }
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Left decorative sidebar */}
      <div className="relative hidden w-1/2 overflow-hidden border-r border-border bg-surface p-12 lg:flex flex-col justify-between">
        <div className="absolute inset-0 aurora opacity-50" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
            <Activity className="size-5" />
          </div>
          <span className="font-display text-2xl tracking-tight">Vitalis</span>
        </div>

        <div className="relative z-10 my-auto max-w-lg">
          <p className="eyebrow mb-3 text-primary">MERN Stack Hospital Platform</p>
          <h1 className="font-display text-5xl leading-tight">
            Smart Hospital Intelligence <br />
            <span className="italic text-primary">& Operational Analytics.</span>
          </h1>
          <p className="mt-4 text-muted-foreground text-sm leading-relaxed">
            Connected to Express.js & MongoDB. Real-time patient histories, doctor scheduling, ward bed matrix, and deterministic operational analytics.
          </p>
        </div>

        <div className="relative z-10 text-xs text-muted-foreground">
           2026 Vitalis Intelligence Platform · MongoDB Database Connected
        </div>
      </div>

      {/* Right authentication panel */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          {/* Header */}
          <div className="text-center sm:text-left">
            <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
              <div className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Activity className="size-4" />
              </div>
              <span className="font-display text-xl">Vitalis</span>
            </div>
            <h2 className="font-display text-3xl">
              {tab === "login" ? "Sign In to Your Account" : "Register Account"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {tab === "login"
                ? "Enter your email and password to access the platform."
                : "Create a new account profile stored in MongoDB."}
            </p>
          </div>

          {/* Toggle Switch */}
          <div className="flex rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setTab("login")}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                tab === "login"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("signup")}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                tab === "signup"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            {tab === "signup" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Select Your Role
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("patient")}
                      className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-medium transition-all ${
                        role === "patient"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-surface text-muted-foreground hover:bg-surface-2"
                      }`}
                    >
                      <UserIcon className="size-4 mb-1" />
                      Patient
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("doctor")}
                      className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-medium transition-all ${
                        role === "doctor"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-surface text-muted-foreground hover:bg-surface-2"
                      }`}
                    >
                      <Stethoscope className="size-4 mb-1" />
                      Doctor
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("admin")}
                      className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-xs font-medium transition-all ${
                        role === "admin"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-surface text-muted-foreground hover:bg-surface-2"
                      }`}
                    >
                      <Shield className="size-4 mb-1" />
                      Admin
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="fullNameInput" className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="fullNameInput"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Lakshmi Narayanan"
                    className="w-full rounded-md border border-input bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="emailInput" className="block text-xs font-medium text-muted-foreground mb-1.5">
                Email Address
              </label>
              <input
                id="emailInput"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-md border border-input bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div>
              <label htmlFor="passwordInput" className="block text-xs font-medium text-muted-foreground mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="passwordInput"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-input bg-surface px-3.5 py-2.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground focus:outline-none"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {tab === "login" ? "Sign In" : `Create ${role.charAt(0).toUpperCase() + role.slice(1)} Account`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
