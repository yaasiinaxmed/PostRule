import { evaluateChange } from "@/lib/ai";
import { errorResponse, json, rateLimit, readJson } from "@/lib/http";
import { createEvaluation, listRules } from "@/lib/repo";
import { changeInputSchema } from "@/lib/validation";

/**
 * Proposed change check.
 * Loads active rules from Netlify Database, evaluates the change against them via Netlify AI
 * Gateway, and stores the audit entry in change_evaluations.
 */
export async function POST(request: Request) {
  try {
    rateLimit(request, "ai", 12, 60_000);
    const change = await readJson(request, changeInputSchema);
    const rules = await listRules({ activeOnly: true });
    const run = await evaluateChange(change, rules);
    const evaluation = await createEvaluation(change, run.value, {
      generatedBy: run.generatedBy,
      model: run.model,
      rulesConsidered: rules.length,
    });
    return json({ evaluation }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
