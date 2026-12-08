"use client";

import { useMemo, useState } from "react";
import { timeAgo } from "@/lib/client-api";
import type { EvaluationRecord, Verdict } from "@/lib/types";
import { Button, ButtonLink, EmptyState, PageHeader, Spinner, VERDICT_LABEL, VerdictBadge } from "../ui";
import { useApp } from "./AppShell";
import { EvaluationView, RiskMeter } from "./EvaluationView";

const SOURCE: Record<EvaluationRecord["source"], string> = {
  manual: "Written by hand",
  github_url: "GitHub",
  github_pr: "Pull request",
  github_commit: "Commit",
  netlify_deploy: "Netlify deploy",
  seed: "Sample",
};

const FILTERS: ("ALL" | Verdict)[] = ["ALL", "HIGH_RISK", "NEEDS_REVIEW", "SAFE"];

export function HistoryPage() {
  const { evaluations, loading, deleteEvaluation } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<"ALL" | Verdict>("ALL");

  const counts = useMemo(() => {
    const c: Record<Verdict, number> = { SAFE: 0, NEEDS_REVIEW: 0, HIGH_RISK: 0 };
    for (const e of evaluations) c[e.verdict] += 1;
    return c;
  }, [evaluations]);

  const filtered = verdict === "ALL" ? evaluations : evaluations.filter((e) => e.verdict === verdict);

  return (
    <div>
      <PageHeader
        title="History"
        description="Every change you've checked, the result, and the rules it was based on."
        actions={
          <ButtonLink href="/check" variant="primary">
            Check a change
          </ButtonLink>
        }
      />

      {loading ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted">
          <Spinner /> Loading history…
        </p>
      ) : evaluations.length === 0 ? (
        <EmptyState title="Nothing checked yet">
          <p>When you check a pull request, commit, or deploy, the result is saved here.</p>
          <div className="mt-5">
            <ButtonLink href="/check" variant="primary">
              Check a change
            </ButtonLink>
          </div>
        </EmptyState>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-1" role="group" aria-label="Filter by result">
            {FILTERS.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={verdict === v}
                onClick={() => setVerdict(v)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  verdict === v ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                {v === "ALL" ? "All" : VERDICT_LABEL[v]}{" "}
                <span className="tabular-nums opacity-60">{v === "ALL" ? evaluations.length : counts[v]}</span>
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="No checks with this result" />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
              {filtered.map((e) => {
                const expanded = open === e.id;
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : e.id)}
                      aria-expanded={expanded}
                      className="flex w-full flex-col gap-2 px-5 py-4 text-left transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-4"
                    >
                      <div className="w-32 shrink-0">
                        <VerdictBadge verdict={e.verdict} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.title}</p>
                        <p className="text-xs text-subtle">
                          {SOURCE[e.source]} · {e.matchedRules.length} matched rule{e.matchedRules.length === 1 ? "" : "s"} · {timeAgo(e.createdAt)}
                        </p>
                      </div>
                      <RiskMeter score={e.riskScore} verdict={e.verdict} />
                      <span className={`hidden text-subtle transition-transform sm:block ${expanded ? "rotate-180" : ""}`} aria-hidden>
                        ⌄
                      </span>
                    </button>
                    {expanded && (
                      <div className="border-t border-border bg-surface-2/50 px-5 py-5">
                        <EvaluationView evaluation={e} compact />
                        <DeleteCheck onDelete={() => deleteEvaluation(e.id)} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function DeleteCheck({ onDelete }: { onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="mt-5 flex justify-end border-t border-border pt-4">
      {confirming ? (
        <span className="flex items-center gap-2">
          <span className="text-sm text-muted">Remove this check from history?</span>
          <Button
            size="sm"
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              await onDelete();
              setBusy(false);
            }}
          >
            Remove
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </span>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
          Remove from history
        </Button>
      )}
    </div>
  );
}
