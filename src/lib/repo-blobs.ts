import "server-only";
import { randomUUID } from "node:crypto";
import { getStore, type Store } from "@netlify/blobs";
import type {
  BugInput,
  ChangeInput,
  EvaluationRecord,
  EvaluationResult,
  GeneratedBy,
  RuleDraft,
  RuleRecord,
} from "./types";

/**
 * Netlify Blobs storage: works on every Netlify plan with no setup. Each bug, rule, and
 * evaluation is one JSON blob in a strongly consistent site-wide store.
 */

interface StoredBug extends BugInput {
  id: string;
  createdAt: string;
}

const STORE_NAME = "postrule";
const SEVERITY_ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

let cached: Store | null = null;

function store(): Store {
  cached ??= getStore({ name: STORE_NAME, consistency: "strong" });
  return cached;
}

/** True when this runtime has a Netlify Blobs context (deployed functions, `netlify dev`). */
export function blobsAvailable(): boolean {
  try {
    store();
    return true;
  } catch {
    return false;
  }
}

async function readAll<T>(prefix: string): Promise<T[]> {
  const s = store();
  const { blobs } = await s.list({ prefix });
  const values = (await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })))) as (T | null)[];
  return values.filter((v): v is T => v !== null);
}

const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);

export async function listRules(options: { activeOnly?: boolean } = {}): Promise<RuleRecord[]> {
  const rules = await readAll<RuleRecord>("rules/");
  return rules
    .filter((r) => !options.activeOnly || r.active)
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || newestFirst(a, b))
    .slice(0, 200);
}

export async function getRule(id: string): Promise<RuleRecord | null> {
  return (await store().get(`rules/${id}`, { type: "json" })) as RuleRecord | null;
}

export async function setRuleActive(id: string, active: boolean): Promise<RuleRecord | null> {
  const rule = await getRule(id);
  if (!rule) return null;
  const updated: RuleRecord = { ...rule, active, updatedAt: new Date().toISOString() };
  await store().setJSON(`rules/${id}`, updated);
  return updated;
}

export async function deleteRule(id: string): Promise<boolean> {
  if (!(await getRule(id))) return false;
  await store().delete(`rules/${id}`);
  return true;
}

export async function createBugWithRule(
  bug: BugInput,
  rule: RuleDraft,
  meta: { generatedBy: GeneratedBy; model: string | null },
): Promise<RuleRecord> {
  const now = new Date().toISOString();
  const stored: StoredBug = { ...bug, sourceUrl: bug.sourceUrl ?? null, id: randomUUID(), createdAt: now };
  const record: RuleRecord = {
    id: randomUUID(),
    bugId: stored.id,
    bugTitle: stored.title,
    bugSourceUrl: stored.sourceUrl ?? null,
    title: rule.title,
    statement: rule.statement,
    invariant: rule.invariant,
    severity: rule.severity,
    verificationCheck: rule.verificationCheck,
    area: rule.area,
    tags: rule.tags,
    rationale: rule.rationale,
    active: true,
    generatedBy: meta.generatedBy,
    model: meta.model,
    createdAt: now,
    updatedAt: now,
  };
  await store().setJSON(`bugs/${stored.id}`, stored);
  await store().setJSON(`rules/${record.id}`, record);
  return record;
}

export async function createEvaluation(
  change: ChangeInput,
  result: EvaluationResult,
  meta: { generatedBy: GeneratedBy; model: string | null; rulesConsidered: number },
): Promise<EvaluationRecord> {
  const record: EvaluationRecord = {
    id: randomUUID(),
    title: change.title,
    changeSummary: change.summary,
    source: change.source,
    sourceUrl: change.sourceUrl ?? null,
    context: change.context ?? {},
    verdict: result.verdict,
    riskScore: result.riskScore,
    summary: result.summary,
    matchedRules: result.matchedRules,
    findings: result.findings,
    checklist: result.checklist,
    rulesConsidered: meta.rulesConsidered,
    generatedBy: meta.generatedBy,
    model: meta.model,
    createdAt: new Date().toISOString(),
  };
  await store().setJSON(`evaluations/${record.id}`, record);
  return record;
}

export async function deleteEvaluation(id: string): Promise<boolean> {
  const key = `evaluations/${id}`;
  if (!(await store().get(key))) return false;
  await store().delete(key);
  return true;
}

export async function listEvaluations(limit = 50): Promise<EvaluationRecord[]> {
  const evaluations = await readAll<EvaluationRecord>("evaluations/");
  return evaluations.sort(newestFirst).slice(0, Math.min(Math.max(limit, 1), 200));
}

export async function getCounts(): Promise<{ bugs: number; rules: number; activeRules: number; evaluations: number }> {
  const s = store();
  const [bugs, rules, evaluations] = await Promise.all([
    s.list({ prefix: "bugs/" }),
    readAll<RuleRecord>("rules/"),
    s.list({ prefix: "evaluations/" }),
  ]);
  return {
    bugs: bugs.blobs.length,
    rules: rules.length,
    activeRules: rules.filter((r) => r.active).length,
    evaluations: evaluations.blobs.length,
  };
}

export async function seedBugExists(title: string): Promise<boolean> {
  const bugs = await readAll<StoredBug>("bugs/");
  return bugs.some((b) => b.source === "seed" && b.title === title);
}

export async function seedEvaluationExists(title: string): Promise<boolean> {
  const evaluations = await readAll<EvaluationRecord>("evaluations/");
  return evaluations.some((e) => e.source === "seed" && e.title === title);
}
