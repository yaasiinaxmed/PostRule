"use client";

import { useState } from "react";
import type { EvaluationRecord } from "@/lib/types";
import { GeneratedByBadge, SeverityBadge, VerdictBadge } from "../ui";

const METER: Record<EvaluationRecord["verdict"], string> = {
  SAFE: "bg-safe",
  NEEDS_REVIEW: "bg-review",
  HIGH_RISK: "bg-risk",
};

export function RiskMeter({ score, verdict }: { score: number; verdict: EvaluationRecord["verdict"] }) {
  return (
    <div className="flex items-center gap-2" title={`Risk score ${score}/100`}>
      <div className="h-1.5 w-28 overflow-hidden rounded-full bg-ink-800">
        <div className={`h-full rounded-full ${METER[verdict]}`} style={{ width: `${Math.max(3, score)}%` }} />
      </div>
      <span className="font-mono text-xs text-ink-300">{score}/100</span>
    </div>
  );
}

/** Full verdict breakdown: matched rules, findings, and an interactive pre-ship checklist. */
export function EvaluationView({ evaluation, compact = false }: { evaluation: EvaluationRecord; compact?: boolean }) {
  const [done, setDone] = useState<Set<number>>(() => new Set());

  return (
    <div className="flex flex-col gap-4">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <VerdictBadge verdict={evaluation.verdict} large />
          <RiskMeter score={evaluation.riskScore} verdict={evaluation.verdict} />
        </div>
      )}
      <p className="text-sm leading-relaxed text-ink-50/90">{evaluation.summary}</p>

      <section>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">
          Matched rules ({evaluation.matchedRules.length} of {evaluation.rulesConsidered} active)
        </h4>
        {evaluation.matchedRules.length === 0 ? (
          <p className="text-sm text-ink-400">No stored rule is implicated by this change.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {evaluation.matchedRules.map((m) => (
              <li key={m.ruleId} className="rounded-md border border-line bg-ink-900 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={m.severity} />
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      m.relevance === "DIRECT" ? "bg-teal-400/15 text-teal-300" : "bg-ink-800 text-ink-300"
                    }`}
                  >
                    {m.relevance}
                  </span>
                  <span className="text-sm font-medium">{m.ruleTitle}</span>
                </div>
                <p className="mt-1 text-sm text-ink-300">{m.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {evaluation.findings.length > 0 && (
        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Risk findings</h4>
          <ul className="flex flex-col gap-2">
            {evaluation.findings.map((f, i) => (
              <li key={i} className="flex gap-3 rounded-md border border-line bg-ink-900 px-3 py-2">
                <div className="pt-0.5">
                  <SeverityBadge severity={f.severity} />
                </div>
                <div>
                  <p className="text-sm font-medium">{f.title}</p>
                  <p className="text-sm text-ink-300">{f.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.checklist.length > 0 && (
        <section>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">
            Pre-ship checklist ({done.size}/{evaluation.checklist.length})
          </h4>
          <ul className="flex flex-col gap-1.5">
            {evaluation.checklist.map((item, i) => (
              <li key={i}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-ink-800">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-teal-400"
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
                  <span className={done.has(i) ? "text-ink-400 line-through" : "text-ink-50/90"}>{item}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-ink-400">
        <GeneratedByBadge generatedBy={evaluation.generatedBy} model={evaluation.model} />
        <span>Saved to change_evaluations · {new Date(evaluation.createdAt).toLocaleString()}</span>
        {evaluation.sourceUrl && (
          <a href={evaluation.sourceUrl} target="_blank" rel="noreferrer" className="text-teal-400 hover:text-teal-300">
            View source ↗
          </a>
        )}
      </div>
    </div>
  );
}
