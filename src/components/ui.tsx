"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import type { GeneratedBy, Severity, Verdict } from "@/lib/types";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-teal-400 text-ink-950 hover:bg-teal-500 disabled:bg-teal-950 disabled:text-teal-300/60",
  secondary: "border border-line bg-ink-800 text-ink-50 hover:border-teal-400 disabled:opacity-50",
  ghost: "text-ink-300 hover:bg-ink-800 hover:text-ink-50 disabled:opacity-50",
  danger: "border border-risk/40 bg-risk-bg text-risk hover:border-risk disabled:opacity-50",
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; loading?: boolean }) {
  const sizing = size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm";
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition disabled:cursor-not-allowed ${sizing} ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={`pr-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 text-sm font-medium text-ink-50">
        {label}
        {hint && <span className="text-xs font-normal text-ink-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-md border border-line bg-ink-900 px-3 py-2 text-sm text-ink-50 placeholder:text-ink-400 transition focus:border-teal-400 focus:outline-none";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputClass} min-h-24 resize-y leading-relaxed ${props.className ?? ""}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-ink-850 ${className}`}>{children}</div>;
}

const SEVERITY_STYLE: Record<Severity, string> = {
  HIGH: "border-risk/40 bg-risk-bg text-risk",
  MEDIUM: "border-review/40 bg-review-bg text-review",
  LOW: "border-line-strong bg-ink-800 text-ink-300",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide ${SEVERITY_STYLE[severity]}`}>
      {severity}
    </span>
  );
}

const VERDICT_STYLE: Record<Verdict, string> = {
  SAFE: "border-safe/40 bg-safe-bg text-safe",
  NEEDS_REVIEW: "border-review/40 bg-review-bg text-review",
  HIGH_RISK: "border-risk/40 bg-risk-bg text-risk",
};

export function VerdictBadge({ verdict, large = false }: { verdict: Verdict; large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border font-mono font-semibold tracking-wide ${
        large ? "px-3 py-1.5 text-base" : "px-2 py-0.5 text-[11px]"
      } ${VERDICT_STYLE[verdict]}`}
    >
      {verdict}
    </span>
  );
}

export function GeneratedByBadge({ generatedBy, model }: { generatedBy: GeneratedBy; model: string | null }) {
  const label =
    generatedBy === "ai_gateway"
      ? `Netlify AI Gateway${model ? ` · ${model}` : ""}`
      : generatedBy === "offline_heuristic"
        ? "Offline heuristic (local dev)"
        : "Sample data";
  const style =
    generatedBy === "ai_gateway" ? "border-teal-400/40 text-teal-300" : "border-line-strong text-ink-400";
  return <span className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${style}`}>{label}</span>;
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[11px] text-ink-300">{children}</span>;
}

export function ErrorNote({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div role="alert" className="flex items-start justify-between gap-3 rounded-md border border-risk/40 bg-risk-bg px-3 py-2 text-sm text-risk">
      <span>{message}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-risk/80 hover:text-risk" aria-label="Dismiss error">
          ×
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid-backdrop flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line px-6 py-12 text-center">
      <p className="font-medium text-ink-50">{title}</p>
      {children && <div className="max-w-md text-sm text-ink-300">{children}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition disabled:opacity-50 ${
        checked ? "border-teal-400 bg-teal-400/80" : "border-line-strong bg-ink-800"
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-ink-50 shadow transition ${checked ? "translate-x-4.5" : "translate-x-0.5"}`}
      />
    </button>
  );
}
