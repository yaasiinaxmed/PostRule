"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/client-api";
import type { RuleRecord } from "@/lib/types";
import { Button, GeneratedByBadge, SeverityBadge, Switch, Tag } from "../ui";

export function RuleCard({
  rule,
  onToggle,
  onDelete,
  highlight = false,
}: {
  rule: RuleRecord;
  onToggle?: (active: boolean) => Promise<void>;
  onDelete?: () => Promise<void>;
  highlight?: boolean;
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
      className={`flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-card transition-opacity ${
        highlight ? "border-link" : "border-border"
      } ${rule.active ? "" : "opacity-60"}`}
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SeverityBadge severity={rule.severity} />
            {rule.area && <span className="text-xs text-subtle">{rule.area}</span>}
          </div>
          <h3 className="text-[15px] font-semibold leading-snug">{rule.title}</h3>
        </div>
        {onToggle && (
          <label className="flex shrink-0 items-center gap-2 text-xs text-muted">
            {rule.active ? "On" : "Off"}
            <Switch
              checked={rule.active}
              label={rule.active ? "Turn rule off" : "Turn rule on"}
              disabled={busy !== null}
              onChange={(v) => run("toggle", () => onToggle(v))}
            />
          </label>
        )}
      </header>

      <p className="text-sm leading-relaxed text-muted">{rule.statement}</p>

      <dl className="grid gap-3 rounded-xl bg-surface-2 p-3.5 text-sm">
        <div>
          <dt className="text-xs font-semibold text-fg">Must always be true</dt>
          <dd className="mt-0.5 leading-relaxed text-muted">{rule.invariant}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-fg">How to verify</dt>
          <dd className="mt-0.5 leading-relaxed text-muted">{rule.verificationCheck}</dd>
        </div>
      </dl>

      {rule.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {rule.tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>
      )}

      <footer className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-subtle">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <GeneratedByBadge generatedBy={rule.generatedBy} model={rule.model} />
          {rule.bugTitle && (
            <span className="min-w-0 truncate">
              From{" "}
              {rule.bugSourceUrl ? (
                <a href={rule.bugSourceUrl} target="_blank" rel="noreferrer" className="text-link hover:underline">
                  {rule.bugTitle}
                </a>
              ) : (
                <span className="text-muted">{rule.bugTitle}</span>
              )}
            </span>
          )}
          <span className="shrink-0 whitespace-nowrap">· {timeAgo(rule.createdAt)}</span>
        </div>
        {onDelete &&
          (confirming ? (
            <span className="flex shrink-0 items-center gap-1">
              <Button size="sm" variant="danger" loading={busy === "delete"} onClick={() => run("delete", onDelete)}>
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} disabled={busy !== null} className="shrink-0 text-subtle hover:text-risk">
              Delete
            </button>
          ))}
      </footer>
    </article>
  );
}
