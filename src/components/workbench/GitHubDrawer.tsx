"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorMessage, timeAgo, useToken, writeToken } from "@/lib/client-api";
import type { BugDraft, ChangeDraft, GhCommit, GhIssue, GhPull, GhRepo, GhUser, GitHubContextResult } from "@/lib/integration-types";
import { Button, EmptyState, ErrorNote, Field, Input, Spinner } from "../ui";
import { GitHubGlyph } from "./ChangeCheckPanel";
import { Drawer, TokenNotice } from "./Drawer";

type ListKind = "issues" | "pulls" | "commits";

type Lists = { issues: GhIssue[]; pulls: GhPull[]; commits: GhCommit[] };

export function GitHubDrawer({
  open,
  onClose,
  kind,
  onKindChange,
  onUseBug,
  onUseChange,
}: {
  open: boolean;
  onClose: () => void;
  kind: ListKind;
  onKindChange: (kind: ListKind) => void;
  onUseBug: (bug: BugDraft) => void;
  onUseChange: (change: ChangeDraft) => void;
}) {
  const token = useToken("github");
  const [tokenInput, setTokenInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [viewer, setViewer] = useState<GhUser | null>(null);
  const [repos, setRepos] = useState<GhRepo[] | null>(null);
  const [repoQuery, setRepoQuery] = useState("");
  const [publicRepo, setPublicRepo] = useState("");
  const [repo, setRepo] = useState<string | null>(null);
  const [lists, setLists] = useState<Partial<Lists>>({});
  const [listError, setListError] = useState<string | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load the viewer + repositories whenever the drawer opens with a stored token.
  useEffect(() => {
    if (!open || !token || viewer) return;
    let cancelled = false;
    Promise.all([api<{ user: GhUser }>("/api/github/me", { tokens: ["github"] }), api<{ repos: GhRepo[] }>("/api/github/repos", { tokens: ["github"] })])
      .then(([me, r]) => {
        if (cancelled) return;
        setViewer(me.user);
        setRepos(r.repos);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [open, token, viewer]);

  const filteredRepos = useMemo(() => {
    const q = repoQuery.trim().toLowerCase();
    return (repos ?? []).filter((r) => !q || r.fullName.toLowerCase().includes(q)).slice(0, 50);
  }, [repos, repoQuery]);

  async function connect() {
    const value = tokenInput.trim();
    if (!value) return;
    setConnecting(true);
    setError(null);
    writeToken("github", value);
    try {
      const [me, r] = await Promise.all([
        api<{ user: GhUser }>("/api/github/me", { tokens: ["github"] }),
        api<{ repos: GhRepo[] }>("/api/github/repos", { tokens: ["github"] }),
      ]);
      setViewer(me.user);
      setRepos(r.repos);
      setTokenInput("");
    } catch (e) {
      writeToken("github", null);
      setError(errorMessage(e));
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    writeToken("github", null);
    setViewer(null);
    setRepos(null);
    setRepo(null);
    setLists({});
    setListError(null);
  }

  // Fetch the selected repo's issues / PRs / commits on demand (works for public repos without a token).
  useEffect(() => {
    if (!open || !repo || lists[kind] !== undefined || listError) return;
    let cancelled = false;
    api<Partial<Lists>>(`/api/github/${kind}?repo=${encodeURIComponent(repo)}`, { tokens: ["github"] })
      .then((data) => {
        if (!cancelled) setLists((prev) => ({ ...prev, [kind]: data[kind] ?? [] }));
      })
      .catch((e: unknown) => {
        if (!cancelled) setListError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [open, repo, kind, lists, listError]);

  const listLoading = repo !== null && lists[kind] === undefined && !listError;

  function selectRepo(fullName: string) {
    setRepo(fullName);
    setLists({});
    setListError(null);
  }

  function switchKind(next: ListKind) {
    setListError(null);
    onKindChange(next);
  }

  async function use(ref: string, contextKind: "issue" | "pull" | "commit") {
    if (!repo) return;
    setBusyRef(ref);
    setError(null);
    try {
      const result = await api<GitHubContextResult>("/api/github/context", {
        method: "POST",
        body: { repo, kind: contextKind, ref },
        tokens: ["github"],
      });
      if (result.kind === "issue") onUseBug(result.bug);
      else onUseChange(result.change);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyRef(null);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="GitHub" icon={<GitHubGlyph className="h-4 w-4" />}>
      <div className="flex flex-col gap-5">
        {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

        {!token ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-ink-300">
              Connect GitHub to browse your repositories, turn issues into rules, and check pull requests or commits.
              A fine-grained token with <span className="font-mono text-ink-50">read-only</span> access to Contents,
              Issues, and Pull requests is enough.
            </p>
            <Field label="Personal access token">
              <Input
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="github_pat_… or ghp_…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void connect();
                }}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={connect} loading={connecting} disabled={!tokenInput.trim()}>
                Connect GitHub
              </Button>
              <a
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noreferrer"
                className="text-sm text-teal-400 hover:text-teal-300"
              >
                Create a token ↗
              </a>
            </div>
            <TokenNotice service="GitHub" />
          </section>
        ) : (
          <section className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
            {viewer ? (
              <span className="flex items-center gap-2 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={viewer.avatarUrl} alt="" width={24} height={24} className="rounded-full" />
                Connected as <span className="font-semibold">@{viewer.login}</span>
              </span>
            ) : (
              <span className="flex items-center gap-2 text-sm text-ink-300">
                <Spinner /> Connecting…
              </span>
            )}
            <Button size="sm" variant="ghost" onClick={disconnect}>
              Disconnect
            </Button>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
            {token ? "Repositories" : "Or browse a public repository (no token)"}
          </p>
          {token ? (
            <>
              <Input value={repoQuery} onChange={(e) => setRepoQuery(e.target.value)} placeholder="Filter repositories…" aria-label="Filter repositories" />
              {repos === null ? (
                <p className="flex items-center gap-2 py-3 text-sm text-ink-400">
                  <Spinner /> Loading repositories…
                </p>
              ) : (
                <ul className="max-h-56 overflow-y-auto rounded-lg border border-line">
                  {filteredRepos.length === 0 && <li className="px-3 py-3 text-sm text-ink-400">No repositories match.</li>}
                  {filteredRepos.map((r) => (
                    <li key={r.fullName}>
                      <button
                        type="button"
                        onClick={() => selectRepo(r.fullName)}
                        className={`flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2 text-left text-sm last:border-b-0 hover:bg-ink-800 ${
                          repo === r.fullName ? "bg-ink-800 text-teal-300" : ""
                        }`}
                      >
                        <span className="truncate font-medium">{r.fullName}</span>
                        <span className="shrink-0 text-xs text-ink-400">
                          {r.private ? "private · " : ""}
                          {timeAgo(r.updatedAt)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
          <div className="flex gap-2">
            <Input value={publicRepo} onChange={(e) => setPublicRepo(e.target.value)} placeholder="owner/name, e.g. netlify/cli" aria-label="Repository owner/name" />
            <Button
              onClick={() => publicRepo.trim() && selectRepo(publicRepo.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, ""))}
              disabled={!/^[\w.-]+\/[\w.-]+$/.test(publicRepo.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, ""))}
            >
              Browse
            </Button>
          </div>
        </section>

        {repo && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold">{repo}</p>
              <div className="flex rounded-md border border-line bg-ink-850 p-0.5" role="tablist">
                {(["issues", "pulls", "commits"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={kind === k}
                    onClick={() => switchKind(k)}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${kind === k ? "bg-ink-700 text-ink-50" : "text-ink-400 hover:text-ink-50"}`}
                  >
                    {k === "pulls" ? "Pull requests" : k[0].toUpperCase() + k.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-ink-400">
              {kind === "issues"
                ? "Pick a bug or incident issue to turn into a rule."
                : "Pick a change to evaluate against your active rules."}
            </p>

            {listError && <ErrorNote message={listError} onDismiss={() => setListError(null)} />}
            {listLoading ? (
              <p className="flex items-center gap-2 py-3 text-sm text-ink-400">
                <Spinner /> Loading {kind}…
              </p>
            ) : (
              <ItemList kind={kind} lists={lists} busyRef={busyRef} onUse={use} />
            )}
          </section>
        )}
      </div>
    </Drawer>
  );
}

function ItemList({
  kind,
  lists,
  busyRef,
  onUse,
}: {
  kind: ListKind;
  lists: Partial<Lists>;
  busyRef: string | null;
  onUse: (ref: string, kind: "issue" | "pull" | "commit") => void;
}) {
  if (kind === "issues") {
    const items = lists.issues ?? [];
    if (items.length === 0) return <EmptyState title="No issues found" />;
    return (
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <Row
            key={i.number}
            title={`#${i.number} ${i.title}`}
            meta={`${i.state}${i.labels.length ? ` · ${i.labels.slice(0, 3).join(", ")}` : ""} · ${timeAgo(i.createdAt)}`}
            href={i.htmlUrl}
            action="Turn into rule"
            busy={busyRef === String(i.number)}
            disabled={busyRef !== null}
            onClick={() => onUse(String(i.number), "issue")}
          />
        ))}
      </ul>
    );
  }
  if (kind === "pulls") {
    const items = lists.pulls ?? [];
    if (items.length === 0) return <EmptyState title="No pull requests found" />;
    return (
      <ul className="flex flex-col gap-2">
        {items.map((p) => (
          <Row
            key={p.number}
            title={`#${p.number} ${p.title}`}
            meta={`${p.merged ? "merged" : p.draft ? "draft" : p.state} · ${p.head} → ${p.base} · ${timeAgo(p.updatedAt)}`}
            href={p.htmlUrl}
            action="Check change"
            busy={busyRef === String(p.number)}
            disabled={busyRef !== null}
            onClick={() => onUse(String(p.number), "pull")}
          />
        ))}
      </ul>
    );
  }
  const items = lists.commits ?? [];
  if (items.length === 0) return <EmptyState title="No commits found" />;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <Row
          key={c.sha}
          title={c.message}
          meta={`${c.shortSha}${c.author ? ` · ${c.author}` : ""} · ${timeAgo(c.date)}`}
          href={c.htmlUrl}
          action="Check change"
          busy={busyRef === c.sha}
          disabled={busyRef !== null}
          onClick={() => onUse(c.sha, "commit")}
        />
      ))}
    </ul>
  );
}

export function Row({
  title,
  meta,
  href,
  action,
  busy,
  disabled,
  onClick,
  tone,
}: {
  title: string;
  meta: string;
  href?: string | null;
  action: string;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
  tone?: "ok" | "warn" | "bad" | null;
}) {
  const dot = tone === "ok" ? "bg-safe" : tone === "warn" ? "bg-review" : tone === "bad" ? "bg-risk" : null;
  return (
    <li className="flex items-center gap-3 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
      {dot && <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {href ? (
            <a href={href} target="_blank" rel="noreferrer" className="hover:text-teal-300">
              {title}
            </a>
          ) : (
            title
          )}
        </p>
        <p className="truncate text-xs text-ink-400">{meta}</p>
      </div>
      <Button size="sm" variant="primary" loading={busy} disabled={disabled} onClick={onClick}>
        {action}
      </Button>
    </li>
  );
}
