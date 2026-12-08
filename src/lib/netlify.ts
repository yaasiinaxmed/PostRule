import "server-only";
import { getCommitChange, githubToken, parseGitHubUrl } from "./github";
import { HttpError } from "./http";
import { cookieToken } from "./oauth";
import type { ChangeDraft, NetlifyDeploy, NetlifySite, NetlifyUser } from "./integration-types";

const API = "https://api.netlify.com/api/v1";
export const NETLIFY_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

/**
 * Netlify token: a personal access token sent in a header, or the sealed "Continue with Netlify"
 * cookie. Forwarded to api.netlify.com only — never logged, never stored.
 */
export function requireNetlifyToken(request: Request): string {
  const token = request.headers.get("x-netlify-token")?.trim();
  if (!token) {
    const fromCookie = cookieToken(request, "netlify");
    if (fromCookie) return fromCookie;
    throw new HttpError(401, "Connect Netlify first.", "NO_TOKEN");
  }
  if (token.length > 400 || /\s/.test(token)) throw new HttpError(400, "That Netlify token doesn't look valid.", "BAD_TOKEN");
  return token;
}

async function nf<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "User-Agent": "PostRule" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.ok) return (await response.json()) as T;
  if (response.status === 401) throw new HttpError(401, "Netlify rejected the sign-in. Disconnect and connect Netlify again.", "NETLIFY_AUTH");
  if (response.status === 403 || response.status === 404) throw new HttpError(404, "Not found on Netlify, or your token can't access it.", "NETLIFY_NOT_FOUND");
  if (response.status === 429) throw new HttpError(429, "Netlify API rate limit reached. Try again shortly.", "NETLIFY_RATE_LIMIT");
  throw new HttpError(502, `Netlify API error (${response.status}).`, "NETLIFY_ERROR");
}

interface RawUser {
  full_name?: string | null;
  slug?: string | null;
}

export async function getNetlifyUser(token: string): Promise<NetlifyUser> {
  const user = await nf<RawUser>("/user", token);
  return { name: user.full_name ?? null, slug: user.slug ?? null };
}

interface RawSite {
  id: string;
  name: string;
  ssl_url?: string | null;
  url?: string | null;
  admin_url?: string | null;
  updated_at?: string | null;
  build_settings?: { repo_url?: string | null } | null;
  published_deploy?: { state?: string | null } | null;
}

export async function listSites(token: string): Promise<NetlifySite[]> {
  const sites = await nf<RawSite[]>("/sites?filter=all&sort_by=updated_at&per_page=100", token);
  return sites.map((s) => ({
    id: s.id,
    name: s.name,
    url: s.ssl_url || s.url || "",
    adminUrl: s.admin_url ?? null,
    repoUrl: s.build_settings?.repo_url ?? null,
    updatedAt: s.updated_at ?? null,
    publishedState: s.published_deploy?.state ?? null,
  }));
}

interface RawDeploy {
  id: string;
  site_id?: string;
  name?: string;
  state: string;
  context?: string | null;
  branch?: string | null;
  commit_ref?: string | null;
  commit_url?: string | null;
  title?: string | null;
  error_message?: string | null;
  created_at?: string | null;
  published_at?: string | null;
  deploy_time?: number | null;
  deploy_ssl_url?: string | null;
  deploy_url?: string | null;
  review_url?: string | null;
  framework?: string | null;
  summary?: { status?: string; messages?: { type?: string; title?: string; description?: string; details?: string }[] } | null;
}

function mapDeploy(d: RawDeploy): NetlifyDeploy {
  return {
    id: d.id,
    state: d.state,
    context: d.context ?? null,
    branch: d.branch ?? null,
    commitRef: d.commit_ref ?? null,
    commitUrl: d.commit_url ?? null,
    title: d.title ?? null,
    errorMessage: d.error_message ?? null,
    createdAt: d.created_at ?? null,
    deployTime: d.deploy_time ?? null,
    deployUrl: d.deploy_ssl_url || d.deploy_url || null,
  };
}

export async function listDeploys(siteId: string, token: string): Promise<NetlifyDeploy[]> {
  const deploys = await nf<RawDeploy[]>(`/sites/${siteId}/deploys?per_page=25`, token);
  return deploys.map(mapDeploy);
}

/**
 * Builds a change description for a Netlify deploy. When the deploy points at a GitHub commit,
 * the commit diff is fetched (public repos work without a token; a connected GitHub token is used
 * if present) so the evaluator sees the actual code change.
 */
export async function getDeployChange(deployId: string, request: Request): Promise<ChangeDraft> {
  const token = requireNetlifyToken(request);
  const deploy = await nf<RawDeploy>(`/deploys/${deployId}`, token);
  const shortSha = deploy.commit_ref ? deploy.commit_ref.slice(0, 7) : null;

  const lines = [
    `Netlify deploy ${deploy.id} for site ${deploy.name ?? deploy.site_id ?? "unknown"}.`,
    `State: ${deploy.state}${deploy.context ? ` · context: ${deploy.context}` : ""}${deploy.branch ? ` · branch: ${deploy.branch}` : ""}${shortSha ? ` · commit: ${shortSha}` : ""}.`,
  ];
  if (deploy.title) lines.push(`Commit / deploy message: ${deploy.title}`);
  if (deploy.error_message) lines.push(`Deploy error: ${deploy.error_message}`);
  for (const message of deploy.summary?.messages?.slice(0, 8) ?? []) {
    const text = [message.title, message.description].filter(Boolean).join(" — ");
    if (text) lines.push(`Deploy summary (${message.type ?? "info"}): ${text}`);
  }

  let diff = "";
  let truncationNote: string | null = null;
  let diffNote: string | null = null;
  const commitTarget = deploy.commit_url ? parseGitHubUrl(deploy.commit_url) : null;
  if (commitTarget?.kind === "commit") {
    try {
      const commit = await getCommitChange(commitTarget.repo, commitTarget.sha, githubToken(request));
      diff = commit.diff;
      truncationNote = commit.truncationNote;
    } catch (error) {
      diffNote =
        error instanceof HttpError
          ? `Commit diff unavailable: ${error.message}`
          : "Commit diff unavailable from GitHub.";
    }
  } else if (deploy.commit_url) {
    diffNote = "Commit is not hosted on GitHub — evaluating deploy metadata only.";
  } else {
    diffNote = "Deploy has no linked commit (manual or CLI deploy) — evaluating deploy metadata only.";
  }
  if (diffNote) lines.push(diffNote);

  return {
    title: `Netlify deploy${deploy.branch ? ` ${deploy.branch}` : ""}${shortSha ? `@${shortSha}` : ""}: ${deploy.title ?? deploy.state}`.slice(0, 300),
    summary: lines.join("\n"),
    diff,
    source: "netlify_deploy",
    sourceUrl: deploy.deploy_ssl_url || deploy.deploy_url || deploy.commit_url || null,
    context: {
      site: deploy.name ?? null,
      deployId: deploy.id,
      state: deploy.state,
      context: deploy.context ?? null,
      branch: deploy.branch ?? null,
      commit: shortSha,
      framework: deploy.framework ?? null,
    },
    truncationNote,
  };
}
