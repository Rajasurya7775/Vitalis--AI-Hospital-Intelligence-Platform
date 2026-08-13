import { useMutation } from "@tanstack/react-query";
import { ChevronDown, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";

import { intelligence } from "@/lib/api";
import type { Insight, Severity } from "@/lib/engine-types";
import { cn } from "@/lib/utils";

export function SeverityDot({ severity }: { severity: Severity }) {
  return (
    <span
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        severity === "critical"
          ? "bg-danger live"
          : severity === "elevated"
            ? "bg-warn"
            : "bg-primary",
      )}
    />
  );
}

export function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "warn" | "danger" | "good";
}) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "num mt-2 text-2xl",
          tone === "warn" && "text-warn",
          tone === "danger" && "text-danger",
          tone === "good" && "text-primary",
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-xs leading-snug text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  action,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-1 text-2xl">{title}</h2>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

const CONF_LABEL = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
} as const;

export function InsightCard({ insight }: { insight: Insight }) {
  const [open, setOpen] = useState(false);
  const explain = useMutation({
    mutationFn: () =>
      intelligence.explain({
        scope: insight.scope,
        title: insight.title,
        kind: insight.kind,
        observation: insight.observation,
        evidence: insight.evidence,
        contributors: insight.contributors,
        metric: insight.metric,
        confidence: insight.confidence,
      }),
  });

  return (
    <article className="bg-surface transition-colors hover:bg-surface-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 px-5 py-4 text-left"
      >
        <span className="mt-2">
          <SeverityDot severity={insight.severity} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              {insight.scope}
            </span>
            <span className="rounded-full border border-border px-2 py-px text-[10px] uppercase tracking-wider text-muted-foreground">
              {insight.kind.replace("_", " ")}
            </span>
          </span>
          <span className="mt-1 block text-base leading-snug text-foreground">{insight.title}</span>
          <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
            {insight.observation}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="space-y-5 border-t border-border px-5 pb-5 pt-4">
          {insight.evidence.length > 0 && (
            <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {insight.evidence.map((e) => (
                <div key={e.label} className="bg-surface-2 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {e.label}
                  </p>
                  <p className="num mt-0.5 text-sm text-foreground">{e.value}</p>
                </div>
              ))}
            </div>
          )}

          <Block label="Analysis">{insight.analysis}</Block>

          {insight.contributors.length > 0 && (
            <div>
              <p className="eyebrow">Likely contributors</p>
              <ul className="mt-2 space-y-1.5">
                {insight.contributors.map((c) => (
                  <li key={c} className="flex gap-2 text-sm text-muted-foreground">
                    <span className="mt-[7px] size-1 shrink-0 rounded-full bg-primary" />
                    <span className="leading-relaxed">{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {insight.prediction && <Block label="Projected impact">{insight.prediction}</Block>}
          <Block label="Recommended review">{insight.recommendation}</Block>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-muted-foreground">
              {CONF_LABEL[insight.confidence]}
            </span>
            <button
              onClick={() => explain.mutate()}
              disabled={explain.isPending}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong px-3 py-1.5 text-xs text-foreground transition-colors hover:bg-accent disabled:opacity-60"
            >
              {explain.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5 text-primary" />
              )}
              Explain with AI
            </button>
          </div>

          {explain.isError && (
            <p className="text-xs text-danger">
              {explain.error instanceof Error ? explain.error.message : "AI layer unavailable"}
            </p>
          )}

          {explain.data && (
            <div className="rounded-md border border-border bg-surface-2 p-4">
              <p className="eyebrow">AI reasoning layer</p>
              <NarrativeText text={explain.data.text} />
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow">{label}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

export function NarrativeText({ text }: { text: string }) {
  const lines = text.split("\n").filter((l) => l.trim());
  return (
    <div className="mt-2 space-y-2">
      {lines.map((line, i) => {
        const m = /^([A-Z][A-Z \-]{3,}):\s*(.*)$/.exec(line.trim());
        if (m) {
          return (
            <p key={i} className="text-sm leading-relaxed">
              <span className="text-[11px] uppercase tracking-[0.12em] text-primary">
                {m[1]?.toLowerCase()}
              </span>
              <br />
              <span className="text-muted-foreground">{m[2]}</span>
            </p>
          );
        }
        return (
          <p key={i} className="pl-3 text-sm leading-relaxed text-muted-foreground">
            {line.trim()}
          </p>
        );
      })}
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
      <p className="text-sm text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
