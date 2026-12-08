import type { BugInput, ChangeInput, EvaluationResult, Finding, MatchedRule, RuleDraft, RuleRecord, Severity } from "./types";

/**
 * Offline heuristic engine — used ONLY in local development when Netlify AI Gateway credentials
 * are absent, so the workbench stays usable without network access. Production always uses the
 * AI Gateway (or returns a clear 503).
 */

const STOPWORDS = new Set(
  "a an and are as at be been but by can for from has have if in into is it its may must never no not of on or our over should so such that the their then there these this to under use used using was were when which while will with without would you your after before during all any each every only than also new add adds added update updates change changes".split(
    " ",
  ),
);

const HIGH_SIGNALS = [
  "outage",
  "data loss",
  "leak",
  "exposed",
  "exposure",
  "security",
  "breach",
  "charge",
  "payment",
  "corrupt",
  "privacy",
  "down",
  "credential",
  "secret",
];
const MEDIUM_SIGNALS = ["degraded", "slow", "latency", "error rate", "partial", "timeout", "failed", "broken"];

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9_][a-z0-9_.\-/]{2,}/g) ?? [])
    .map((t) => t.replace(/[.\-/]+$/, ""))
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function topKeywords(text: string, count: number): string[] {
  const freq = new Map<string, number>();
  for (const token of tokenize(text)) freq.set(token, (freq.get(token) ?? 0) + 1);
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, count)
    .map(([t]) => t);
}

function severityFor(bug: BugInput): Severity {
  const text = `${bug.impact} ${bug.whatHappened}`.toLowerCase();
  if (HIGH_SIGNALS.some((s) => text.includes(s))) return "HIGH";
  if (MEDIUM_SIGNALS.some((s) => text.includes(s))) return "MEDIUM";
  return "LOW";
}

function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : trimmed).trim();
}

export function heuristicRule(bug: BugInput): RuleDraft {
  const area = bug.area.trim() || "general";
  const cause = bug.rootCause.trim() ? firstSentence(bug.rootCause) : firstSentence(bug.whatHappened);
  const tags = topKeywords(`${bug.title} ${bug.area} ${bug.rootCause} ${bug.whatHappened}`, 6);
  return {
    title: `Guard ${area} against: ${bug.title}`.slice(0, 120),
    statement: `Changes touching ${area} must not reintroduce the failure mode behind "${bug.title}". Root cause to guard against: ${cause}`,
    invariant: `The condition that caused "${bug.title}" cannot occur in ${area} without a failing check.`,
    severity: severityFor(bug),
    verificationCheck: `Add a regression test or CI check in ${area} that reproduces "${bug.title}" and fails if the root cause returns.`,
    area,
    tags,
    rationale: `Derived offline from the incident report (impact: ${bug.impact.trim() || "not stated"}).`,
  };
}

export function heuristicEvaluation(change: ChangeInput, rules: RuleRecord[]): EvaluationResult {
  const changeTokens = new Set(tokenize(`${change.title} ${change.summary} ${change.diff}`));
  const matchedRules: MatchedRule[] = [];
  const findings: Finding[] = [];

  for (const rule of rules) {
    // Match on the rule's curated tags (plus its area) — statement prose is too generic for keyword matching.
    const keywords = new Set([...rule.tags, rule.area].flatMap((t) => tokenize(t)).filter((t) => t.length >= 4));
    const hits = [...keywords].filter((t) => changeTokens.has(t));
    if (hits.length === 0) continue;
    const relevance: MatchedRule["relevance"] = hits.length >= 3 ? "DIRECT" : "PARTIAL";
    if (relevance === "PARTIAL" && hits.length === 1 && rule.severity === "LOW") continue;
    matchedRules.push({
      ruleId: rule.id,
      ruleTitle: rule.title,
      severity: rule.severity,
      relevance,
      reason: `Change mentions ${hits.slice(0, 5).join(", ")} — tags tied to this rule.`,
    });
    findings.push({
      severity: relevance === "DIRECT" ? rule.severity : rule.severity === "HIGH" ? "MEDIUM" : "LOW",
      title: `Touches "${rule.title}"`,
      detail: `Confirm the change satisfies: ${rule.invariant}`,
      ruleId: rule.id,
    });
  }

  const weight: Record<Severity, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  matchedRules.sort((a, b) => weight[b.severity] - weight[a.severity] || (a.relevance === "DIRECT" ? -1 : 1));

  const directHigh = matchedRules.some((m) => m.relevance === "DIRECT" && m.severity === "HIGH");
  const anyDirect = matchedRules.some((m) => m.relevance === "DIRECT");
  const verdict = directHigh ? "HIGH_RISK" : matchedRules.length > 0 ? "NEEDS_REVIEW" : "SAFE";
  const riskScore = Math.min(
    100,
    matchedRules.reduce((sum, m) => sum + weight[m.severity] * (m.relevance === "DIRECT" ? 18 : 8), 0) +
      (anyDirect ? 10 : 0),
  );

  const checklist = matchedRules
    .slice(0, 5)
    .map((m) => rules.find((r) => r.id === m.ruleId)?.verificationCheck)
    .filter((c): c is string => Boolean(c));
  if (checklist.length === 0) checklist.push("No stored rule matched — run the standard test suite and review the deploy preview.");

  return {
    verdict,
    riskScore,
    summary:
      matchedRules.length === 0
        ? "Offline keyword check found no stored rule related to this change."
        : `Offline keyword check matched ${matchedRules.length} rule(s); ${directHigh ? "at least one HIGH-severity rule is directly implicated" : "review the implicated rules before shipping"}. Connect Netlify AI Gateway for a semantic evaluation.`,
    matchedRules,
    findings,
    checklist,
  };
}
