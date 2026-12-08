import { connection } from "next/server";
import { errorResponse, json } from "@/lib/http";
import { listRules } from "@/lib/repo";

export async function GET(request: Request) {
  await connection();
  try {
    const activeOnly = new URL(request.url).searchParams.get("active") === "true";
    const rules = await listRules({ activeOnly });
    return json({ rules });
  } catch (error) {
    return errorResponse(error);
  }
}
