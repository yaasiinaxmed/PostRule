"use client";

import { useState } from "react";
import type { EvaluationRecord, Verdict } from "@/lib/types";
import { GeneratedByBadge, SeverityBadge, VerdictBadge } from "../ui";

const METER: Record<Verdict, string> = {
  SAFE: "bg-safe",
  NEEDS_REVIEW: "bg-review",
  HIGH_RISK: "bg-risk",
};

const HEADLINE: Record<Verdict, string> = {
  SAFE: "No past incident is at risk of repeating.",
  NEEDS_REVIEW: "This change touches areas where things broke before.",
  HIGH_RISK: "This change is likely to repeat a past incident.",
};

export function RiskMeter({ score, verdict }: { score: number; verdict: Verdict }) {
  return (
    <div className="flex items-center gap-2" title={`Risk score ${score} out of 100`}>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-3">
        <div className={`h-full rounded-full ${METER[verdict]}`} style={{ width: `${Math.max(4, score)}%` }} />
      </div>
      <span className="text-xs tabular-nums text-subtle">{score}/100</span>
    </div>
  );
}

/** Verdict breakdown: matched rules, findings, and a pre-ship checklist the user can tick off. */
export function EvaluationView({ evaluation, compact = false }: { evaluation: EvaluationRecord; compact?: boolean }) {
  const [done, setDone] = useState<Set<number>>(() => new Set());

  return (
    <div className="flex flex-col gap-5">
      {!compact && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <VerdictBadge verdict={evaluation.verdict} large />
            <RiskMeter score={evaluation.riskScore} verdict={evaluation.verdict} />
          </div>
          <p className="text-lg font-semibold leading-snug">{HEADLINE[evaluation.verdict]}</p>
        </div>
      )}
      <p className="text-sm leading-relaxed text-muted">{evaluation.summary}</p>

      <section>
        <h4 className="mb-2 text-sm font-semibold">
          Matched rules <span className="font-normal text-subtle">· {evaluation.matchedRules.length} of {evaluation.rulesConsidered} active</span>
        </h4>
        {evaluation.matchedRules.length === 0 ? (
          <p className="text-sm text-muted">None of your rules apply to this change.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {evaluation.matchedRules.map((m) => (
              <li key={m.ruleId} className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={m.severity} />
                  <span className="text-sm font-medium">{m.ruleTitle}</span>
                  {m.relevance === "DIRECT" && <span className="text-xs font-medium text-risk">Direct match</span>}
                </div>
                <p className="mt-1 text-sm text-muted">{m.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {evaluation.findings.length > 0 && (
        <section>
          <h4 className="mb-2 text-sm font-semibold">Findings</h4>
          <ul className="flex flex-col gap-2">
            {evaluation.findings.map((f, i) => (
              <li key={i} className="flex gap-3 rounded-xl border border-border p-3">
                <div className="pt-0.5">
                  <SeverityBadge severity={f.severity} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{f.title}</p>
                  <p className="text-sm text-muted">{f.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.checklist.length > 0 && (
        <section>
          <h4 className="mb-2 text-sm font-semibold">
            Before you ship <span className="font-normal text-subtle">· {done.size}/{evaluation.checklist.length} done</span>
          </h4>
          <ul className="flex flex-col gap-1">
            {evaluation.checklist.map((item, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-[#00807C]"
                    checked={done.has(i)}
                    onChange={() =>
                      setDone((prev) => {
                        const next = new Set(prev);
                        if (next.has(i)) next.delete(i);
                        else next.add(i);
                        return next;
                      })
                    }
                  />
                  <span className={done.has(i) ? "text-subtle line-through" : "text-fg"}>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-subtle">
        <GeneratedByBadge generatedBy={evaluation.generatedBy} model={evaluation.model} />
        <span>Saved to history · {new Date(evaluation.createdAt).toLocaleString()}</span>
        {evaluation.sourceUrl && (
          <a href={evaluation.sourceUrl} target="_blank" rel="noreferrer" className="text-link hover:underline">
            View source ↗
          </a>
        )}
      </div>
    </div>
  );
}
