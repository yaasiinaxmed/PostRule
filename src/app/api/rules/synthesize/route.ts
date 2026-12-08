import { synthesizeRule } from "@/lib/ai";
import { errorResponse, json, rateLimit, readJson } from "@/lib/http";
import { createBugWithRule } from "@/lib/repo";
import { bugInputSchema } from "@/lib/validation";

/**
 * Past bug / issue → Rule.
 * Netlify AI Gateway synthesizes a structured rule; the bug and rule are stored together in
 * Netlify Database.
 */
export async function POST(request: Request) {
  try {
    rateLimit(request, "ai", 12, 60_000);
    const bug = await readJson(request, bugInputSchema);
    const run = await synthesizeRule(bug);
    const rule = await createBugWithRule(bug, run.value, { generatedBy: run.generatedBy, model: run.model });
    return json({ rule, generatedBy: run.generatedBy, model: run.model }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
