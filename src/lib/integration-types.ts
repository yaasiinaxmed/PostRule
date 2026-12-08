// Types shared by the GitHub / Netlify integration routes and the client drawers.
import type { ChangeSource } from "./types";

export interface BugDraft {
  title: string;
  area: string;
  whatHappened: string;
  rootCause: string;
  impact: string;
  sourceUrl: string | null;
}

export interface ChangeDraft {
  title: string;
  summary: string;
  diff: string;
  source: ChangeSource;
  sourceUrl: string | null;
  context: Record<string, string | number | boolean | null>;
  /** Human-readable note when the diff was shortened to fit the evaluation budget. */
  truncationNote: string | null;
}

export type GitHubContextResult =
  | { kind: "repo"; repo: GhRepoDetail }
  | { kind: "issue"; bug: BugDraft }
  | { kind: "pull" | "commit"; change: ChangeDraft };

export interface GhUser {
  login: string;
  name: string | null;
  avatarUrl: string;
}

export interface GhRepo {
  fullName: string;
  private: boolean;
  description: string | null;
  htmlUrl: string;
  defaultBranch: string;
  openIssues: number;
  updatedAt: string;
}

export interface GhRepoDetail extends GhRepo {
  stars: number;
  language: string | null;
}

export interface GhIssue {
  number: number;
  title: string;
  state: string;
  labels: string[];
  htmlUrl: string;
  author: string | null;
  comments: number;
  createdAt: string;
}

export interface GhPull {
  number: number;
  title: string;
  state: string;
  merged: boolean;
  draft: boolean;
  htmlUrl: string;
  author: string | null;
  head: string;
  base: string;
  updatedAt: string;
}

export interface GhCommit {
  sha: string;
  shortSha: string;
  message: string;
  author: string | null;
  htmlUrl: string;
  date: string | null;
}

export interface NetlifyUser {
  name: string | null;
  slug: string | null;
}

export interface NetlifySite {
  id: string;
  name: string;
  url: string;
  adminUrl: string | null;
  repoUrl: string | null;
  updatedAt: string | null;
  publishedState: string | null;
}

export interface NetlifyDeploy {
  id: string;
  state: string;
  context: string | null;
  branch: string | null;
  commitRef: string | null;
  commitUrl: string | null;
  title: string | null;
  errorMessage: string | null;
  createdAt: string | null;
  deployTime: number | null;
  deployUrl: string | null;
}

export interface IntegrationState {
  /** This deployment has an OAuth app configured ("Continue with …" is offered). */
  available: boolean;
  /** This browser holds a valid sign-in cookie. */
  connected: boolean;
}

export interface IntegrationSession {
  github: IntegrationState;
  netlify: IntegrationState;
}
