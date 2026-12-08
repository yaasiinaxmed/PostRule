import { connection } from "next/server";
import { listRepos, requireGithubToken } from "@/lib/github";
import { errorResponse, json } from "@/lib/http";

export async function GET(request: Request) {
  await connection();
  try {
    const repos = await listRepos(requireGithubToken(request));
    return json({ repos });
  } catch (error) {
    return errorResponse(error);
  }
}
