/**
 * PostRule schema for Netlify Database (Postgres).
 *
 * The same DDL lives in netlify/database/migrations/0001_postrule_init/migration.sql
 * so production deploys apply it before publish. It is also applied idempotently at
 * runtime (CREATE ... IF NOT EXISTS) so local databases and fresh branches work on
 * first use without a manual migration step.
 */
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS bugs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    area text NOT NULL DEFAULT '',
    what_happened text NOT NULL DEFAULT '',
    root_cause text NOT NULL DEFAULT '',
    impact text NOT NULL DEFAULT '',
    source text NOT NULL DEFAULT 'manual',
    source_url text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS rules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    bug_id uuid REFERENCES bugs(id) ON DELETE SET NULL,
    title text NOT NULL,
    statement text NOT NULL,
    invariant text NOT NULL,
    severity text NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    verification_check text NOT NULL,
    area text NOT NULL DEFAULT '',
    tags text[] NOT NULL DEFAULT '{}',
    rationale text NOT NULL DEFAULT '',
    active boolean NOT NULL DEFAULT true,
    generated_by text NOT NULL DEFAULT 'ai_gateway',
    model text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS rules_active_idx ON rules (active, severity)`,
  `CREATE TABLE IF NOT EXISTS change_evaluations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    change_summary text NOT NULL DEFAULT '',
    source text NOT NULL DEFAULT 'manual',
    source_url text,
    context jsonb NOT NULL DEFAULT '{}'::jsonb,
    verdict text NOT NULL CHECK (verdict IN ('SAFE', 'NEEDS_REVIEW', 'HIGH_RISK')),
    risk_score integer NOT NULL DEFAULT 0,
    summary text NOT NULL DEFAULT '',
    matched_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
    findings jsonb NOT NULL DEFAULT '[]'::jsonb,
    checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
    rules_considered integer NOT NULL DEFAULT 0,
    generated_by text NOT NULL DEFAULT 'ai_gateway',
    model text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS change_evaluations_created_idx ON change_evaluations (created_at DESC)`,
];
