import type { BugInput, ChangeInput, EvaluationResult, RuleDraft, Verdict } from "./types";

export interface SeedRule {
  bug: BugInput;
  rule: RuleDraft;
}

export const SEED_RULES: SeedRule[] = [
  {
    bug: {
      title: "Checkout outage after cache key change",
      area: "checkout / edge cache",
      whatHappened:
        "A refactor changed the CDN cache key for /api/cart to drop the session cookie. Users started receiving other shoppers' carts for 22 minutes until the change was rolled back.",
      rootCause:
        "Personalized API responses were cached at the edge without varying on the session. No test asserted that cart responses are private.",
      impact: "Cross-user data exposure for ~1,400 sessions; checkout disabled for 22 minutes.",
      source: "seed",
    },
    rule: {
      title: "Personalized responses must never be shared-cached",
      statement:
        "Any route that returns user- or session-specific data must send Cache-Control: private, no-store (or vary on the session identity) and must not be cached at the CDN.",
      invariant: "For every authenticated route R, cache(R) is either disabled or keyed by the session identity.",
      severity: "HIGH",
      verificationCheck:
        "Integration test: request /api/cart as two different sessions through the CDN and assert the bodies differ and Cache-Control contains 'private'.",
      area: "edge cache",
      tags: ["cache", "cdn", "privacy", "headers", "checkout"],
      rationale: "Shared caching of personalized responses leaks data across users.",
    },
  },
  {
    bug: {
      title: "Migration locked orders table during peak traffic",
      area: "database / migrations",
      whatHappened:
        "A migration added a NOT NULL column with a default and a new index on orders in one deploy. Postgres held an ACCESS EXCLUSIVE lock for 9 minutes and writes queued until timeouts.",
      rootCause: "Schema change was not written in expand/contract form and the index was not built CONCURRENTLY.",
      impact: "Order writes failed for 9 minutes; 3% of orders lost before retry logic kicked in.",
      source: "seed",
    },
    rule: {
      title: "Schema migrations must be online and backwards compatible",
      statement:
        "Migrations on hot tables must use expand/contract: add nullable columns first, backfill in batches, build indexes CONCURRENTLY, and never drop or rename a column still read by the running release.",
      invariant: "Every migration can run while the previous release is serving traffic, without long exclusive locks.",
      severity: "HIGH",
      verificationCheck:
        "CI runs migrations against a production-sized snapshot with lock_timeout = 2s and fails if any statement needs an ACCESS EXCLUSIVE lock longer than that.",
      area: "database",
      tags: ["migration", "postgres", "schema", "index", "lock", "sql"],
      rationale: "Blocking DDL on hot tables turns a deploy into an outage.",
    },
  },
  {
    bug: {
      title: "Feature flag defaulted to ON when config service timed out",
      area: "feature flags",
      whatHappened:
        "The flag client returned `true` on timeout for an unfinished payments redesign, exposing it to 30% of users during a config-service brownout.",
      rootCause: "Fail-open default in the flag SDK wrapper; no test for the timeout path.",
      impact: "Broken payment form for 30% of users for 41 minutes.",
      source: "seed",
    },
    rule: {
      title: "Feature flags must fail closed",
      statement:
        "When flag evaluation errors or times out, the client must return the flag's safe default (off for unreleased features).",
      invariant: "evaluate(flag) under error === flag.safeDefault, and safeDefault is OFF for unreleased features.",
      severity: "MEDIUM",
      verificationCheck: "Unit test that stubs the config service with a timeout and asserts every unreleased flag evaluates to false.",
      area: "feature flags",
      tags: ["feature-flag", "config", "timeout", "default", "rollout"],
      rationale: "Fail-open flags release unfinished features during infrastructure incidents.",
    },
  },
  {
    bug: {
      title: "Webhook retries double-charged customers",
      area: "payments / webhooks",
      whatHappened:
        "The payment provider retried a webhook after our handler took 31s. The handler was not idempotent and created a second charge for 212 customers.",
      rootCause: "No idempotency key check on the charge-created webhook handler.",
      impact: "212 duplicate charges, manual refunds, support backlog.",
      source: "seed",
    },
    rule: {
      title: "Webhook and payment handlers must be idempotent",
      statement:
        "Handlers that move money or create external side effects must dedupe on the provider's event or idempotency key before acting.",
      invariant: "Processing the same event N times has the same effect as processing it once.",
      severity: "HIGH",
      verificationCheck: "Contract test replays the same webhook payload three times and asserts exactly one charge record exists.",
      area: "payments",
      tags: ["webhook", "payments", "idempotency", "retry", "stripe"],
      rationale: "Providers retry on slow or failed responses; duplicates must be harmless.",
    },
  },
  {
    bug: {
      title: "Secrets exposed through client bundle env prefix",
      area: "frontend build",
      whatHappened:
        "An internal API key was renamed with a NEXT_PUBLIC_ prefix to fix a build error, shipping it in the client bundle for 3 days.",
      rootCause: "No guard on which environment variables may be exposed to the browser.",
      impact: "Key rotation, audit of third-party API usage.",
      source: "seed",
    },
    rule: {
      title: "Only allow-listed env vars may be exposed to the browser",
      statement:
        "Environment variables with a public prefix (NEXT_PUBLIC_, VITE_, PUBLIC_) must be on an allow-list and must never contain credentials.",
      invariant: "The client bundle contains no value from a secret-scoped environment variable.",
      severity: "HIGH",
      verificationCheck: "Build step scans the client bundle for secret values and fails on any public-prefixed var not on the allow-list.",
      area: "build / env",
      tags: ["secrets", "env", "next_public", "bundle", "security"],
      rationale: "Public env prefixes inline values into JavaScript anyone can download.",
    },
  },
  {
    bug: {
      title: "Unbounded retry loop amplified a partner API outage",
      area: "integrations",
      whatHappened:
        "During a partner API outage our sync job retried immediately in a tight loop, hitting their rate limit and getting our key suspended for 6 hours.",
      rootCause: "Retries had no backoff, jitter, or cap.",
      impact: "Inventory sync stopped for 6 hours after the partner recovered.",
      source: "seed",
    },
    rule: {
      title: "Outbound retries need exponential backoff, jitter, and a cap",
      statement:
        "Every retry loop calling an external service must use exponential backoff with jitter, a max attempt count, and must respect Retry-After.",
      invariant: "No client issues more than N attempts per request, and attempt k waits at least base * 2^k.",
      severity: "MEDIUM",
      verificationCheck: "Unit test with a fake clock asserts delays grow exponentially and the loop stops after max attempts.",
      area: "integrations",
      tags: ["retry", "backoff", "rate-limit", "http", "resilience"],
      rationale: "Aggressive retries turn a partner incident into our incident.",
    },
  },
];

export interface SeedEvaluation {
  change: ChangeInput;
  verdict: Verdict;
  riskScore: number;
  summary: string;
  /** Matched rules referenced by seed rule title; resolved to IDs at seed time. */
  matches: { ruleTitle: string; relevance: "DIRECT" | "PARTIAL"; reason: string }[];
  findings: Omit<EvaluationResult["findings"][number], "ruleId">[];
  checklist: string[];
}

export const SEED_EVALUATIONS: SeedEvaluation[] = [
  {
    change: {
      title: "Add CDN caching to /api/cart and /api/profile",
      summary: "Adds `Netlify-CDN-Cache-Control: public, s-maxage=300` to cart and profile API responses to reduce origin load.",
      diff: "+ headers.set('Netlify-CDN-Cache-Control', 'public, s-maxage=300')",
      source: "seed",
      context: { branch: "perf/cdn-cache-api", filesChanged: 2 },
    },
    verdict: "HIGH_RISK",
    riskScore: 92,
    summary:
      "The change caches personalized cart and profile responses publicly at the CDN, which directly repeats the checkout outage that produced this rule.",
    matches: [
      {
        ruleTitle: "Personalized responses must never be shared-cached",
        relevance: "DIRECT",
        reason: "Sets a public CDN cache header on session-specific routes.",
      },
    ],
    findings: [
      {
        severity: "HIGH",
        title: "Public caching on authenticated routes",
        detail: "/api/cart and /api/profile return per-session data but would be served from a shared cache for 5 minutes.",
      },
    ],
    checklist: [
      "Remove public caching from /api/cart and /api/profile or vary on the session cookie.",
      "Run the two-session CDN integration test before merging.",
    ],
  },
  {
    change: {
      title: "Bump docs site dependencies",
      summary: "Updates the static docs site's markdown renderer and syntax highlighter to their latest minor versions.",
      diff: "package.json: remark 15.0.1 → 15.1.0, shiki 1.22.0 → 1.24.2",
      source: "seed",
      context: { branch: "chore/docs-deps", filesChanged: 2 },
    },
    verdict: "SAFE",
    riskScore: 8,
    summary: "Dependency bump on a static docs site; no stored rule covers caching, migrations, payments, flags, secrets, or retries here.",
    matches: [],
    findings: [],
    checklist: ["Check the deploy preview renders code blocks correctly."],
  },
];
