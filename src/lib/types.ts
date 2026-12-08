// Shared domain types used by API routes and the client workbench.

export const SEVERITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const VERDICTS = ["SAFE", "NEEDS_REVIEW", "HIGH_RISK"] as const;
export type Verdict = (typeof VERDICTS)[number];

/** `ai_gateway`: any model via Netlify AI Gateway (or Anthropic direct); `openai`: OpenAI called directly. */
export type GeneratedBy = "ai_gateway" | "openai" | "offline_heuristic" | "seed";

export type BugSource = "manual" | "github_issue" | "seed";

export type ChangeSource =
  | "manual"
  | "github_url"
  | "github_pr"
  | "github_commit"
  | "netlify_deploy"
  | "seed";

export interface BugInput {
  title: string;
  area: string;
  whatHappened: string;
  rootCause: string;
  impact: string;
  source: BugSource;
  sourceUrl?: string | null;
}

export interface BugRecord extends BugInput {
  id: string;
  createdAt: string;
}

export interface RuleDraft {
  title: string;
  statement: string;
  invariant: string;
  severity: Severity;
  verificationCheck: string;
  area: string;
  tags: string[];
  rationale: string;
}

export interface RuleRecord extends RuleDraft {
  id: string;
  bugId: string | null;
  bugTitle: string | null;
  bugSourceUrl: string | null;
  active: boolean;
  generatedBy: GeneratedBy;
  model: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChangeInput {
  title: string;
  summary: string;
  diff: string;
  source: ChangeSource;
  sourceUrl?: string | null;
  /** Free-form metadata shown in the audit trail (branch, deploy state, files changed…). */
  context?: Record<string, string | number | boolean | null>;
}

export interface MatchedRule {
  ruleId: string;
  ruleTitle: string;
  severity: Severity;
  relevance: "DIRECT" | "PARTIAL";
  reason: string;
}

export interface Finding {
  severity: Severity;
  title: string;
  detail: string;
  ruleId: string | null;
}

export interface EvaluationResult {
  verdict: Verdict;
  riskScore: number;
  summary: string;
  matchedRules: MatchedRule[];
  findings: Finding[];
  checklist: string[];
}

export interface EvaluationRecord extends EvaluationResult {
  id: string;
  title: string;
  changeSummary: string;
  source: ChangeSource;
  sourceUrl: string | null;
  context: Record<string, string | number | boolean | null>;
  rulesConsidered: number;
  generatedBy: GeneratedBy;
  model: string | null;
  createdAt: string;
}

export interface StatusReport {
  database: {
    /** Where PostRule stores data: Postgres (Netlify Database) or Netlify Blobs. */
    backend: "postgres" | "blobs" | null;
    configured: boolean;
    connected: boolean;
    envVar: string | null;
    message: string;
    counts: { bugs: number; rules: number; activeRules: number; evaluations: number } | null;
  };
  ai: {
    configured: boolean;
    mode: "netlify_ai_gateway" | "custom_gateway" | "openai" | "offline_heuristic" | "unavailable";
    model: string;
    message: string;
  };
  runtime: { onNetlify: boolean; context: string | null; nodeEnv: string };
}

export interface ApiErrorBody {
  error: string;
  code?: string;
}
