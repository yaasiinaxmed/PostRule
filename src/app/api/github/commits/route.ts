import { connection } from "next/server";
import { githubToken, listCommits, REPO_PATTERN } from "@/lib/github";
import { errorResponse, HttpError, json } from "@/lib/http";

/** Lists recent commits for ?repo=owner/name. Works for public repos without a token. */
export async function GET(request: Request) {
  await connection();
  try {
    const repo = new URL(request.url).searchParams.get("repo")?.trim() ?? "";
    if (!REPO_PATTERN.test(repo)) throw new HttpError(400, "Pass ?repo=owner/name.", "INVALID_INPUT");
    const commits = await listCommits(repo, githubToken(request));
    return json({ commits });
  } catch (error) {
    return errorResponse(error);
  }
}
