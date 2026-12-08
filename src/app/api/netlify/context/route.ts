import { z } from "zod";
import { errorResponse, json, rateLimit, readJson } from "@/lib/http";
import { getDeployChange, NETLIFY_ID_PATTERN } from "@/lib/netlify";

const bodySchema = z.object({ deployId: z.string().trim().regex(NETLIFY_ID_PATTERN, "invalid deploy id") });

/** Turns a Netlify deploy (and its GitHub commit diff, when available) into a change to evaluate. */
export async function POST(request: Request) {
  try {
    rateLimit(request, "netlify-context", 30, 60_000);
    const { deployId } = await readJson(request, bodySchema);
    const change = await getDeployChange(deployId, request);
    return json({ kind: "deploy", change });
  } catch (error) {
    return errorResponse(error);
  }
}
