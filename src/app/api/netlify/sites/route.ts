import { connection } from "next/server";
import { errorResponse, json } from "@/lib/http";
import { listSites, requireNetlifyToken } from "@/lib/netlify";

export async function GET(request: Request) {
  await connection();
  try {
    const sites = await listSites(requireNetlifyToken(request));
    return json({ sites });
  } catch (error) {
    return errorResponse(error);
  }
}
