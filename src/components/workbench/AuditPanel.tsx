"use client";

import { useMemo, useState } from "react";
import { timeAgo } from "@/lib/client-api";
import type { EvaluationRecord, Verdict } from "@/lib/types";
import { Button, EmptyState, VerdictBadge } from "../ui";
import { EvaluationView, RiskMeter } from "./EvaluationView";

const SOURCE: Record<EvaluationRecord["source"], string> = {
  manual: "manual",
  github_url: "github",
  github_pr: "github pr",
  github_commit: "github commit",
  netlify_deploy: "netlify deploy",
  seed: "sample",
};

export function AuditPanel({
  evaluations,
  loading,
  onCheck,
}: {
  evaluations: EvaluationRecord[];
  loading: boolean;
  onCheck: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<"ALL" | Verdict>("ALL");

  const counts = useMemo(() => {
    const c: Record<Verdict, number> = { SAFE: 0, NEEDS_REVIEW: 0, HIGH_RISK: 0 };
    for (const e of evaluations) c[e.verdict] += 1;
    return c;
  }, [evaluations]);

  const filtered = verdict === "ALL" ? evaluations : evaluations.filter((e) => e.verdict === verdict);

  if (!loading && evaluations.length === 0) {
    return (
      <EmptyState title="No change checks yet">
        <p>Every evaluation is stored in Netlify Database&apos;s change_evaluations table as an audit trail.</p>
        <div className="mt-4">
          <Button variant="primary" onClick={onCheck}>
            Check a change
          </Button>
        </div>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Audit history</h2>
          <p className="text-sm text-ink-300">Every verdict, the rules it was based on, and who/what produced it.</p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by verdict">
          {(["ALL", "HIGH_RISK", "NEEDS_REVIEW", "SAFE"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVerdict(v)}
              className={`rounded-md border px-2 py-1 font-mono text-[11px] font-semibold ${
                verdict === v ? "border-teal-400 text-ink-50" : "border-line text-ink-400 hover:text-ink-50"
              }`}
            >
              {v === "ALL" ? `ALL ${evaluations.length}` : `${v} ${counts[v]}`}
            </button>
          ))}
        </div>
      </div>

      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-ink-850">
        {filtered.map((e) => {
          const expanded = open === e.id;
          return (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : e.id)}
                aria-expanded={expanded}
                className="flex w-full flex-col gap-2 px-4 py-3 text-left transition hover:bg-ink-800 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="w-32 shrink-0">
                  <VerdictBadge verdict={e.verdict} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.title}</p>
                  <p className="text-xs text-ink-400">
                    {SOURCE[e.source]} · {e.matchedRules.length} matched rule{e.matchedRules.length === 1 ? "" : "s"} ·{" "}
                    {timeAgo(e.createdAt)}
                  </p>
                </div>
                <RiskMeter score={e.riskScore} verdict={e.verdict} />
                <span className="hidden text-ink-400 sm:block" aria-hidden>
                  {expanded ? "▾" : "▸"}
                </span>
              </button>
              {expanded && (
                <div className="border-t border-line bg-ink-900/60 px-4 py-4">
                  <EvaluationView evaluation={e} compact />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
