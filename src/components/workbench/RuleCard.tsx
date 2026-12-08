"use client";

import { useState, type ReactNode } from "react";
import type { RuleRecord } from "@/lib/types";
import { timeAgo } from "@/lib/client-api";
import { Button, GeneratedByBadge, SeverityBadge, Switch, Tag } from "../ui";

export function RuleCard({
  rule,
  onToggle,
  onDelete,
  highlight = false,
  footer,
}: {
  rule: RuleRecord;
  onToggle?: (active: boolean) => Promise<void>;
  onDelete?: () => Promise<void>;
  highlight?: boolean;
  footer?: ReactNode;
}) {
  const [busy, setBusy] = useState<"toggle" | "delete" | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function run(kind: "toggle" | "delete", fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border bg-ink-850 p-4 transition ${
        highlight ? "border-teal-400 shadow-[0_0_0_1px_rgba(0,199,183,0.35)]" : "border-line"
      } ${rule.active ? "" : "opacity-60"}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={rule.severity} />
            {rule.area && <span className="text-xs text-ink-400">{rule.area}</span>}
            {!rule.active && <span className="text-xs font-medium text-ink-400">· inactive</span>}
          </div>
          <h3 className="font-semibold leading-snug text-ink-50">{rule.title}</h3>
        </div>
        {onToggle && (
          <div className="flex shrink-0 items-center gap-2 pt-0.5">
            <span className="text-xs text-ink-400">{rule.active ? "Active" : "Off"}</span>
            <Switch
              checked={rule.active}
              label={rule.active ? "Deactivate rule" : "Activate rule"}
              disabled={busy !== null}
              onChange={(v) => run("toggle", () => onToggle(v))}
            />
          </div>
        )}
      </header>

      <p className="text-sm leading-relaxed text-ink-50/90">{rule.statement}</p>

      <dl className="grid gap-2 text-sm">
        <div className="rounded-md border border-line bg-ink-900 px-3 py-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">Invariant</dt>
          <dd className="mt-0.5 font-mono text-[13px] leading-relaxed text-ink-50/90">{rule.invariant}</dd>
        </div>
        <div className="rounded-md border border-line bg-ink-900 px-3 py-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">Verification check</dt>
          <dd className="mt-0.5 leading-relaxed text-ink-300">{rule.verificationCheck}</dd>
        </div>
      </dl>

      {rule.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {rule.tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-400">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <GeneratedByBadge generatedBy={rule.generatedBy} model={rule.model} />
          {rule.bugTitle && (
            <span className="truncate">
              from{" "}
              {rule.bugSourceUrl ? (
                <a href={rule.bugSourceUrl} target="_blank" rel="noreferrer" className="text-teal-400 hover:text-teal-300">
                  {rule.bugTitle}
                </a>
              ) : (
                <span className="text-ink-300">{rule.bugTitle}</span>
              )}
            </span>
          )}
          <span>· {timeAgo(rule.createdAt)}</span>
        </div>
        {onDelete &&
          (confirming ? (
            <span className="flex items-center gap-1.5">
              <Button size="sm" variant="danger" loading={busy === "delete"} onClick={() => run("delete", onDelete)}>
                Delete rule
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </span>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} disabled={busy !== null}>
              Delete
            </Button>
          ))}
      </footer>
      {footer}
    </article>
  );
}
