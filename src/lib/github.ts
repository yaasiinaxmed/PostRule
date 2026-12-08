import "server-only";
import { HttpError } from "./http";
import { cookieToken } from "./oauth";
import type {
  BugDraft,
  ChangeDraft,
  GhCommit,
  GhIssue,
  GhPull,
  GhRepo,
  GhRepoDetail,
  GhUser,
  GitHubContextResult,
} from "./integration-types";

const API = "https://api.github.com";
/** Diff budget sent to the evaluator; keeps AI Gateway calls fast and affordable. */
const DIFF_BUDGET = 60_000;

export const REPO_PATTERN = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;

/**
 * The optional GitHub token: a personal access token sent in a header, or the sealed
 * "Continue with GitHub" cookie. Only forwarded to api.github.com — never logged, never stored.
 */
export function githubToken(request: Request): string | null {
  const token = request.headers.get("x-github-token")?.trim();
  if (!token) return cookieToken(request, "github");
  if (token.length > 400 || /\s/.test(token)) throw new HttpError(400, "That GitHub token doesn't look valid.", "BAD_TOKEN");
  return token;
}

export function requireGithubToken(request: Request): string {
  const token = githubToken(request);
  if (!token) throw new HttpError(401, "Connect GitHub to browse your repositories.", "NO_TOKEN");
  return token;
}

async function gh<T>(path: string, token: string | null): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "PostRule",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.ok) return (await response.json()) as T;

  if (response.status === 401) throw new HttpError(401, "GitHub rejected the token. Reconnect with a valid token.", "GITHUB_AUTH");
  if ((response.status === 403 || response.status === 429) && response.headers.get("x-ratelimit-remaining") === "0") {
    throw new HttpError(
      429,
      token
        ? "GitHub API rate limit reached for this token. Try again later."
        : "GitHub's unauthenticated rate limit (60 requests/hour) was reached. Connect GitHub with a token to continue.",
      "GITHUB_RATE_LIMIT",
    );
  }
  if (response.status === 404 || response.status === 403) {
    throw new HttpError(
      404,
      token
        ? "Not found on GitHub, or your token can't access it."
        : "Not found on GitHub. If the repository is private, connect GitHub with a token that can read it.",
      "GITHUB_NOT_FOUND",
    );
  }
  throw new HttpError(502, `GitHub API error (${response.status}).`, "GITHUB_ERROR");
}

// ---------- URL parsing ----------

export type ParsedGitHubUrl =
  | { kind: "repo"; repo: string }
  | { kind: "pull"; repo: string; number: number }
  | { kind: "issue"; repo: string; number: number }
  | { kind: "commit"; repo: string; sha: string };

export function parseGitHubUrl(input: string): ParsedGitHubUrl | null {
  const trimmed = input.trim().replace(/\/+$/, "");
  // Bare "owner/name" (or "github.com/owner/name" without a scheme).
  const bare = trimmed.replace(/^(?:www\.)?github\.com\//i, "").replace(/\.git$/i, "");
  if (!/^https?:\/\//i.test(trimmed) && REPO_PATTERN.test(bare)) return { kind: "repo", repo: bare };

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
  const [owner, rawName, type, ref, sub, subRef] = url.pathname.split("/").filter(Boolean);
  if (!owner || !rawName) return null;
  const repo = `${owner}/${rawName.replace(/\.git$/i, "")}`;
  if (!REPO_PATTERN.test(repo)) return null;
  // Repo home or any repo-level page (tree, pulls, issues, commits, …) resolves to the repo itself.
  if (!type || !ref || !["pull", "issues", "commit"].includes(type)) return { kind: "repo", repo };
  if (type === "pull" && /^\d+$/.test(ref)) {
    // Commit inside a PR (…/pull/12/commits/<sha>) is treated as that commit.
    if (sub === "commits" && subRef && /^[0-9a-f]{7,40}$/i.test(subRef)) return { kind: "commit", repo, sha: subRef };
    return { kind: "pull", repo, number: Number(ref) };
  }
  if (type === "issues" && /^\d+$/.test(ref)) return { kind: "issue", repo, number: Number(ref) };
  if (type === "commit" && /^[0-9a-f]{7,40}$/i.test(ref)) return { kind: "commit", repo, sha: ref };
  return null;
}

// ---------- Listing ----------

interface RawUser {
  login: string;
  name?: string | null;
  avatar_url: string;
}

export async function getViewer(token: string): Promise<GhUser> {
  const user = await gh<RawUser>("/user", token);
  return { login: user.login, name: user.name ?? null, avatarUrl: user.avatar_url };
}

interface RawRepo {
  full_name: string;
  private: boolean;
  description: string | null;
  html_url: string;
  default_branch: string;
  open_issues_count: number;
  updated_at: string;
}

export async function listRepos(token: string): Promise<GhRepo[]> {
  const repos = await gh<RawRepo[]>("/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member", token);
  return repos.map((r) => ({
    fullName: r.full_name,
    private: r.private,
    description: r.description,
    htmlUrl: r.html_url,
    defaultBranch: r.default_branch,
    openIssues: r.open_issues_count,
    updatedAt: r.updated_at,
  }));
}

interface RawRepoDetail extends RawRepo {
  stargazers_count: number;
  language: string | null;
}

export async function getRepo(repo: string, token: string | null): Promise<GhRepoDetail> {
  const r = await gh<RawRepoDetail>(`/repos/${repo}`, token);
  return {
    fullName: r.full_name,
    private: r.private,
    description: r.description,
    htmlUrl: r.html_url,
    defaultBranch: r.default_branch,
    openIssues: r.open_issues_count,
    updatedAt: r.updated_at,
    stars: r.stargazers_count,
    language: r.language,
  };
}

interface RawIssue {
  number: number;
  title: string;
  state: string;
  labels: (string | { name?: string })[];
  html_url: string;
  user: { login: string } | null;
  comments: number;
  created_at: string;
  body: string | null;
  pull_request?: unknown;
}

export async function listIssues(repo: string, token: string | null): Promise<GhIssue[]> {
  const issues = await gh<RawIssue[]>(`/repos/${repo}/issues?state=all&sort=updated&per_page=100`, token);
  return issues
    .filter((i) => !i.pull_request)
    .map((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      labels: i.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean),
      htmlUrl: i.html_url,
      author: i.user?.login ?? null,
      comments: i.comments,
      createdAt: i.created_at,
    }));
}

interface RawPull {
  number: number;
  title: string;
  state: string;
  merged_at: string | null;
  draft?: boolean;
  html_url: string;
  user: { login: string } | null;
  head: { ref: string };
  base: { ref: string };
  updated_at: string;
  body: string | null;
  additions?: number;
  deletions?: number;
  changed_files?: number;
}

export async function listPulls(repo: string, token: string | null): Promise<GhPull[]> {
  const pulls = await gh<RawPull[]>(`/repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=30`, token);
  return pulls.map((p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    merged: Boolean(p.merged_at),
    draft: Boolean(p.draft),
    htmlUrl: p.html_url,
    author: p.user?.login ?? null,
    head: p.head.ref,
    base: p.base.ref,
    updatedAt: p.updated_at,
  }));
}

interface RawCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name?: string; date?: string } | null };
  author: { login: string } | null;
  stats?: { additions: number; deletions: number; total: number };
  files?: RawFile[];
}

export async function listCommits(repo: string, token: string | null): Promise<GhCommit[]> {
  const commits = await gh<RawCommit[]>(`/repos/${repo}/commits?per_page=30`, token);
  return commits.map((c) => ({
    sha: c.sha,
    shortSha: c.sha.slice(0, 7),
    message: c.commit.message.split("\n")[0],
    author: c.author?.login ?? c.commit.author?.name ?? null,
    htmlUrl: c.html_url,
    date: c.commit.author?.date ?? null,
  }));
}

// ---------- Context builders ----------

interface RawFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

function assembleDiff(files: RawFile[], totalFiles: number): { diff: string; note: string | null } {
  let used = 0;
  const parts: string[] = [];
  const listedOnly: string[] = [];
  for (const file of files) {
    const header = `--- ${file.filename} (${file.status}, +${file.additions} −${file.deletions})`;
    const body = file.patch ?? "[binary or too large for GitHub to show a patch]";
    const block = `${header}\n${body}`;
    if (used + block.length <= DIFF_BUDGET) {
      parts.push(block);
      used += block.length + 2;
    } else {
      listedOnly.push(`${file.filename} (+${file.additions} −${file.deletions})`);
    }
  }
  const notes: string[] = [];
  if (listedOnly.length > 0) {
    parts.push(`[Files listed without patch to stay within the review budget]\n${listedOnly.join("\n")}`);
    notes.push(`${files.length - listedOnly.length} of ${files.length} file patches included in full; ${listedOnly.length} listed by name only.`);
  }
  if (totalFiles > files.length) {
    notes.push(`GitHub returned ${files.length} of ${totalFiles} changed files.`);
  }
  return { diff: parts.join("\n\n"), note: notes.length ? notes.join(" ") : null };
}

function clip(text: string | null | undefined, max: number): string {
  const value = (text ?? "").trim();
  return value.length > max ? `${value.slice(0, max)}\n[…truncated]` : value;
}

/** Pulls "Root cause" / "Impact" style sections out of an issue body when present. */
function section(body: string, names: string[]): string {
  const pattern = new RegExp(
    `^#{1,6}\\s*(?:${names.join("|")})\\b[^\\n]*\\n([\\s\\S]*?)(?=^#{1,6}\\s|$(?![\\s\\S]))`,
    "im",
  );
  const match = body.match(pattern);
  return match ? match[1].trim() : "";
}

export async function getIssueBug(repo: string, number: number, token: string | null): Promise<BugDraft> {
  const issue = await gh<RawIssue>(`/repos/${repo}/issues/${number}`, token);
  if (issue.pull_request) {
    throw new HttpError(400, "That number is a pull request — use it in “Check a change” instead.", "NOT_AN_ISSUE");
  }
  const body = issue.body ?? "";
  const labels = issue.labels.map((l) => (typeof l === "string" ? l : (l.name ?? ""))).filter(Boolean);
  const rootCause = section(body, ["root cause", "cause", "why"]);
  const impact = section(body, ["impact", "customer impact", "user impact", "severity"]);
  return {
    title: issue.title.slice(0, 200),
    area: (labels.filter((l) => !/^(bug|incident|p\d|sev\d?|priority)/i.test(l)).join(", ") || repo.split("/")[1]).slice(0, 120),
    whatHappened: clip(body || issue.title, 7000),
    rootCause: clip(rootCause, 4000),
    impact: clip(impact, 1800),
    sourceUrl: issue.html_url,
  };
}

export async function getPullChange(repo: string, number: number, token: string | null): Promise<ChangeDraft> {
  const [pull, files] = await Promise.all([
    gh<RawPull>(`/repos/${repo}/pulls/${number}`, token),
    gh<RawFile[]>(`/repos/${repo}/pulls/${number}/files?per_page=100`, token),
  ]);
  const { diff, note } = assembleDiff(files, pull.changed_files ?? files.length);
  return {
    title: `PR #${pull.number}: ${pull.title}`.slice(0, 300),
    summary: clip(pull.body, 6000) || pull.title,
    diff,
    source: "github_pr",
    sourceUrl: pull.html_url,
    context: {
      repo,
      head: pull.head.ref,
      base: pull.base.ref,
      state: pull.merged_at ? "merged" : pull.state,
      filesChanged: pull.changed_files ?? files.length,
      additions: pull.additions ?? null,
      deletions: pull.deletions ?? null,
    },
    truncationNote: note,
  };
}

export async function getCommitChange(repo: string, sha: string, token: string | null): Promise<ChangeDraft> {
  const commit = await gh<RawCommit>(`/repos/${repo}/commits/${sha}`, token);
  const files = commit.files ?? [];
  const { diff, note } = assembleDiff(files, files.length);
  const [subject, ...rest] = commit.commit.message.split("\n");
  return {
    title: `${commit.sha.slice(0, 7)}: ${subject}`.slice(0, 300),
    summary: clip(rest.join("\n").trim() || subject, 6000),
    diff,
    source: "github_commit",
    sourceUrl: commit.html_url,
    context: {
      repo,
      sha: commit.sha,
      author: commit.author?.login ?? commit.commit.author?.name ?? null,
      filesChanged: files.length,
      additions: commit.stats?.additions ?? null,
      deletions: commit.stats?.deletions ?? null,
    },
    truncationNote: note,
  };
}

export async function getContext(target: ParsedGitHubUrl, token: string | null): Promise<GitHubContextResult> {
  switch (target.kind) {
    case "repo":
      return { kind: "repo", repo: await getRepo(target.repo, token) };
    case "issue":
      return { kind: "issue", bug: await getIssueBug(target.repo, target.number, token) };
    case "pull":
      return { kind: "pull", change: await getPullChange(target.repo, target.number, token) };
    case "commit":
      return { kind: "commit", change: await getCommitChange(target.repo, target.sha, token) };
  }
}
