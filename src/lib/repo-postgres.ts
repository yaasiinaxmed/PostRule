import "server-only";
import { db, withTransaction } from "./db";
import type {
  BugInput,
  ChangeInput,
  EvaluationRecord,
  EvaluationResult,
  Finding,
  GeneratedBy,
  MatchedRule,
  RuleDraft,
  RuleRecord,
  Severity,
} from "./types";

interface RuleRow {
  id: string;
  bug_id: string | null;
  bug_title: string | null;
  bug_source_url: string | null;
  title: string;
  statement: string;
  invariant: string;
  severity: Severity;
  verification_check: string;
  area: string;
  tags: string[] | null;
  rationale: string;
  active: boolean;
  generated_by: GeneratedBy;
  model: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface EvaluationRow {
  id: string;
  title: string;
  change_summary: string;
  source: EvaluationRecord["source"];
  source_url: string | null;
  context: EvaluationRecord["context"] | null;
  verdict: EvaluationRecord["verdict"];
  risk_score: number;
  summary: string;
  matched_rules: MatchedRule[] | null;
  findings: Finding[] | null;
  checklist: string[] | null;
  rules_considered: number;
  generated_by: GeneratedBy;
  model: string | null;
  created_at: Date | string;
}

const iso = (value: Date | string) => (value instanceof Date ? value.toISOString() : new Date(value).toISOString());

function mapRule(row: RuleRow): RuleRecord {
  return {
    id: row.id,
    bugId: row.bug_id,
    bugTitle: row.bug_title,
    bugSourceUrl: row.bug_source_url,
    title: row.title,
    statement: row.statement,
    invariant: row.invariant,
    severity: row.severity,
    verificationCheck: row.verification_check,
    area: row.area,
    tags: row.tags ?? [],
    rationale: row.rationale,
    active: row.active,
    generatedBy: row.generated_by,
    model: row.model,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapEvaluation(row: EvaluationRow): EvaluationRecord {
  return {
    id: row.id,
    title: row.title,
    changeSummary: row.change_summary,
    source: row.source,
    sourceUrl: row.source_url,
    context: row.context ?? {},
    verdict: row.verdict,
    riskScore: row.risk_score,
    summary: row.summary,
    matchedRules: row.matched_rules ?? [],
    findings: row.findings ?? [],
    checklist: row.checklist ?? [],
    rulesConsidered: row.rules_considered,
    generatedBy: row.generated_by,
    model: row.model,
    createdAt: iso(row.created_at),
  };
}

const RULE_SELECT = `
  SELECT r.*, b.title AS bug_title, b.source_url AS bug_source_url
  FROM rules r
  LEFT JOIN bugs b ON b.id = r.bug_id`;

export async function listRules(options: { activeOnly?: boolean } = {}): Promise<RuleRecord[]> {
  const pool = await db();
  const where = options.activeOnly ? "WHERE r.active = true" : "";
  const { rows } = await pool.query<RuleRow>(
    `${RULE_SELECT} ${where}
     ORDER BY CASE r.severity WHEN 'HIGH' THEN 0 WHEN 'MEDIUM' THEN 1 ELSE 2 END, r.created_at DESC
     LIMIT 200`,
  );
  return rows.map(mapRule);
}

export async function getRule(id: string): Promise<RuleRecord | null> {
  const pool = await db();
  const { rows } = await pool.query<RuleRow>(`${RULE_SELECT} WHERE r.id = $1`, [id]);
  return rows[0] ? mapRule(rows[0]) : null;
}

export async function setRuleActive(id: string, active: boolean): Promise<RuleRecord | null> {
  const pool = await db();
  const { rowCount } = await pool.query(`UPDATE rules SET active = $2, updated_at = now() WHERE id = $1`, [id, active]);
  if (!rowCount) return null;
  return getRule(id);
}

export async function deleteRule(id: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(`DELETE FROM rules WHERE id = $1`, [id]);
  return Boolean(rowCount);
}

export async function deleteEvaluation(id: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(`DELETE FROM change_evaluations WHERE id = $1`, [id]);
  return Boolean(rowCount);
}

/** Persists the bug and its generated rule atomically. */
export async function createBugWithRule(
  bug: BugInput,
  rule: RuleDraft,
  meta: { generatedBy: GeneratedBy; model: string | null },
): Promise<RuleRecord> {
  const ruleId = await withTransaction(async (client) => {
    const bugResult = await client.query<{ id: string }>(
      `INSERT INTO bugs (title, area, what_happened, root_cause, impact, source, source_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [bug.title, bug.area, bug.whatHappened, bug.rootCause, bug.impact, bug.source, bug.sourceUrl ?? null],
    );
    const bugId = bugResult.rows[0].id;
    const ruleResult = await client.query<{ id: string }>(
      `INSERT INTO rules (bug_id, title, statement, invariant, severity, verification_check, area, tags, rationale, generated_by, model)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [
        bugId,
        rule.title,
        rule.statement,
        rule.invariant,
        rule.severity,
        rule.verificationCheck,
        rule.area,
        rule.tags,
        rule.rationale,
        meta.generatedBy,
        meta.model,
      ],
    );
    return ruleResult.rows[0].id;
  });
  const created = await getRule(ruleId);
  if (!created) throw new Error("Rule was saved but could not be read back.");
  return created;
}

export async function createEvaluation(
  change: ChangeInput,
  result: EvaluationResult,
  meta: { generatedBy: GeneratedBy; model: string | null; rulesConsidered: number },
): Promise<EvaluationRecord> {
  const pool = await db();
  const { rows } = await pool.query<EvaluationRow>(
    `INSERT INTO change_evaluations
       (title, change_summary, source, source_url, context, verdict, risk_score, summary,
        matched_rules, findings, checklist, rules_considered, generated_by, model)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9::jsonb, $10::jsonb, $11::jsonb, $12, $13, $14)
     RETURNING *`,
    [
      change.title,
      change.summary,
      change.source,
      change.sourceUrl ?? null,
      JSON.stringify(change.context ?? {}),
      result.verdict,
      result.riskScore,
      result.summary,
      JSON.stringify(result.matchedRules),
      JSON.stringify(result.findings),
      JSON.stringify(result.checklist),
      meta.rulesConsidered,
      meta.generatedBy,
      meta.model,
    ],
  );
  return mapEvaluation(rows[0]);
}

export async function listEvaluations(limit = 50): Promise<EvaluationRecord[]> {
  const pool = await db();
  const { rows } = await pool.query<EvaluationRow>(
    `SELECT * FROM change_evaluations ORDER BY created_at DESC LIMIT $1`,
    [Math.min(Math.max(limit, 1), 200)],
  );
  return rows.map(mapEvaluation);
}

export async function getCounts(): Promise<{ bugs: number; rules: number; activeRules: number; evaluations: number }> {
  const pool = await db();
  const { rows } = await pool.query<{ bugs: string; rules: string; active_rules: string; evaluations: string }>(
    `SELECT
       (SELECT count(*) FROM bugs) AS bugs,
       (SELECT count(*) FROM rules) AS rules,
       (SELECT count(*) FROM rules WHERE active) AS active_rules,
       (SELECT count(*) FROM change_evaluations) AS evaluations`,
  );
  const row = rows[0];
  return {
    bugs: Number(row.bugs),
    rules: Number(row.rules),
    activeRules: Number(row.active_rules),
    evaluations: Number(row.evaluations),
  };
}

/** Returns true when a seed record with this title already exists (keeps seeding idempotent). */
export async function seedBugExists(title: string): Promise<boolean> {
  const pool = await db();
  const { rows } = await pool.query(`SELECT 1 FROM bugs WHERE source = 'seed' AND title = $1 LIMIT 1`, [title]);
  return rows.length > 0;
}

export async function seedEvaluationExists(title: string): Promise<boolean> {
  const pool = await db();
  const { rows } = await pool.query(`SELECT 1 FROM change_evaluations WHERE source = 'seed' AND title = $1 LIMIT 1`, [
    title,
  ]);
  return rows.length > 0;
}
