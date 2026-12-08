import { connection } from "next/server";
import { errorResponse, HttpError, json } from "@/lib/http";
import { listDeploys, NETLIFY_ID_PATTERN, requireNetlifyToken } from "@/lib/netlify";

/** Recent deploys (production, previews, and failed builds) for ?siteId=. */
export async function GET(request: Request) {
  await connection();
  try {
    const token = requireNetlifyToken(request);
    const siteId = new URL(request.url).searchParams.get("siteId")?.trim() ?? "";
    if (!NETLIFY_ID_PATTERN.test(siteId)) throw new HttpError(400, "Pass ?siteId=<netlify site id>.", "INVALID_INPUT");
    const deploys = await listDeploys(siteId, token);
    return json({ deploys });
  } catch (error) {
    return errorResponse(error);
  }
}
