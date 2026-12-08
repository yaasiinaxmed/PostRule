"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import type { GeneratedBy, Severity, Verdict } from "@/lib/types";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-50",
  secondary: "border border-border-strong bg-surface text-fg hover:border-fg disabled:opacity-50",
  ghost: "text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-50",
  danger: "border border-risk/40 bg-risk-bg text-risk hover:border-risk disabled:opacity-50",
};

const SIZES = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-[15px]",
};

export function buttonClass(variant: Variant = "secondary", size: keyof typeof SIZES = "md", extra = "") {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed ${SIZES[size]} ${VARIANTS[variant]} ${extra}`;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES; loading?: boolean }) {
  return (
    <button type="button" disabled={disabled || loading} className={buttonClass(variant, size, className)} {...props}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  size?: keyof typeof SIZES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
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
      <span className="flex items-baseline justify-between gap-3 text-sm font-medium text-fg">
        {label}
        {hint && <span className="text-xs font-normal text-subtle">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-fg placeholder:text-subtle transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-accent/30";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} h-10 ${props.className ?? ""}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputClass} min-h-24 resize-y leading-relaxed ${props.className ?? ""}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-border bg-surface shadow-card ${className}`}>{children}</div>;
}

const SEVERITY_STYLE: Record<Severity, string> = {
  HIGH: "bg-risk-bg text-risk",
  MEDIUM: "bg-review-bg text-review",
  LOW: "bg-surface-3 text-muted",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tracking-wide ${SEVERITY_STYLE[severity]}`}>
      {severity}
    </span>
  );
}

const VERDICT_STYLE: Record<Verdict, string> = {
  SAFE: "bg-safe-bg text-safe",
  NEEDS_REVIEW: "bg-review-bg text-review",
  HIGH_RISK: "bg-risk-bg text-risk",
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  SAFE: "Safe",
  NEEDS_REVIEW: "Needs review",
  HIGH_RISK: "High risk",
};

export function VerdictBadge({ verdict, large = false }: { verdict: Verdict; large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${large ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-0.5 text-xs"} ${VERDICT_STYLE[verdict]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {VERDICT_LABEL[verdict]}
    </span>
  );
}

export function GeneratedByBadge({ generatedBy, model }: { generatedBy: GeneratedBy; model: string | null }) {
  const label =
    generatedBy === "ai_gateway"
      ? `Netlify AI Gateway${model ? ` · ${model}` : ""}`
      : generatedBy === "openai"
        ? `OpenAI${model ? ` · ${model}` : ""}`
      : generatedBy === "offline_heuristic"
        ? "Offline heuristic (local dev)"
        : "Sample data";
  return <span className="shrink-0 whitespace-nowrap rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] font-medium text-muted">{label}</span>;
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">{children}</span>;
}

export function Notice({
  tone = "info",
  children,
  onDismiss,
}: {
  tone?: "info" | "warn" | "error";
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const style =
    tone === "error"
      ? "border-risk/30 bg-risk-bg text-risk"
      : tone === "warn"
        ? "border-review/30 bg-review-bg text-review"
        : "border-border bg-surface-2 text-muted";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${style}`}>
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="-my-0.5 text-lg leading-none opacity-70 hover:opacity-100" aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}

export function ErrorNote({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <Notice tone="error" onDismiss={onDismiss}>
      {message}
    </Notice>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong px-6 py-14 text-center">
      <p className="font-semibold text-fg">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? "bg-link" : "bg-surface-3"
      }`}
    >
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4.5" : "translate-x-0.5"}`} />
    </button>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-10 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
