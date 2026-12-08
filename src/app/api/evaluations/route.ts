import { connection } from "next/server";
import { errorResponse, json } from "@/lib/http";
import { listEvaluations } from "@/lib/repo";

export async function GET(request: Request) {
  await connection();
  try {
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? 50);
    const evaluations = await listEvaluations(Number.isFinite(limit) ? limit : 50);
    return json({ evaluations });
  } catch (error) {
    return errorResponse(error);
  }
}
