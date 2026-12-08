import { errorResponse, json, rateLimit } from "@/lib/http";
import {
  createBugWithRule,
  createEvaluation,
  getCounts,
  listRules,
  seedBugExists,
  seedEvaluationExists,
} from "@/lib/repo";
import { SEED_EVALUATIONS, SEED_RULES } from "@/lib/seed-data";
import type { MatchedRule } from "@/lib/types";

/**
 * One-click sample data so judges and visitors can explore PostRule without writing anything
 * or connecting accounts. Idempotent: seed records are matched by title and never duplicated.
 */
export async function POST(request: Request) {
  try {
    rateLimit(request, "seed", 6, 60_000);

    let rulesCreated = 0;
    for (const item of SEED_RULES) {
      if (await seedBugExists(item.bug.title)) continue;
      await createBugWithRule(item.bug, item.rule, { generatedBy: "seed", model: null });
      rulesCreated += 1;
    }

    const rules = await listRules();
    const byTitle = new Map(rules.map((r) => [r.title, r]));

    let evaluationsCreated = 0;
    for (const item of SEED_EVALUATIONS) {
      if (await seedEvaluationExists(item.change.title)) continue;
      const matchedRules: MatchedRule[] = item.matches.flatMap((m) => {
        const rule = byTitle.get(m.ruleTitle);
        return rule
          ? [{ ruleId: rule.id, ruleTitle: rule.title, severity: rule.severity, relevance: m.relevance, reason: m.reason }]
          : [];
      });
      const primaryRuleId = matchedRules[0]?.ruleId ?? null;
      await createEvaluation(
        item.change,
        {
          verdict: item.verdict,
          riskScore: item.riskScore,
          summary: item.summary,
          matchedRules,
          findings: item.findings.map((f) => ({ ...f, ruleId: primaryRuleId })),
          checklist: item.checklist,
        },
        { generatedBy: "seed", model: null, rulesConsidered: rules.filter((r) => r.active).length },
      );
      evaluationsCreated += 1;
    }

    const counts = await getCounts();
    return json({ rulesCreated, evaluationsCreated, counts });
  } catch (error) {
    return errorResponse(error);
  }
}
