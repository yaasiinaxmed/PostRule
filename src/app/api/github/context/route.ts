import { z } from "zod";
import { getContext, githubToken, parseGitHubUrl, REPO_PATTERN, type ParsedGitHubUrl } from "@/lib/github";
import { errorResponse, HttpError, json, rateLimit, readJson } from "@/lib/http";

const bodySchema = z.union([
  z.object({ url: z.string().trim().min(1).max(500) }),
  z.object({
    repo: z.string().trim().regex(REPO_PATTERN, "repo must be owner/name"),
    kind: z.enum(["issue", "pull", "commit"]),
    ref: z.string().trim().min(1).max(64),
  }),
]);

/**
 * Resolves a GitHub repository, PR, commit, or issue URL into PostRule input.
 * Accepts a pasted public URL (no account needed) or a repo + ref selected in the GitHub drawer.
 */
export async function POST(request: Request) {
  try {
    rateLimit(request, "github-context", 30, 60_000);
    const body = await readJson(request, bodySchema);
    let target: ParsedGitHubUrl;
    if ("url" in body) {
      const parsed = parseGitHubUrl(body.url);
      if (!parsed) {
        throw new HttpError(
          400,
          "Paste a GitHub repository, pull request, commit, or issue URL — e.g. https://github.com/owner/repo.",
          "INVALID_URL",
        );
      }
      target = parsed;
    } else if (body.kind === "commit") {
      if (!/^[0-9a-f]{7,40}$/i.test(body.ref)) throw new HttpError(400, "Commit ref must be a SHA.", "INVALID_INPUT");
      target = { kind: "commit", repo: body.repo, sha: body.ref };
    } else {
      if (!/^\d+$/.test(body.ref)) throw new HttpError(400, "Ref must be a number.", "INVALID_INPUT");
      target = { kind: body.kind, repo: body.repo, number: Number(body.ref) };
    }
    return json(await getContext(target, githubToken(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
