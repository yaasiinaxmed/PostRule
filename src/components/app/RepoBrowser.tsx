"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GitHubMark } from "@/components/logos";
import { api, errorMessage, timeAgo } from "@/lib/client-api";
import type { GhCommit, GhIssue, GhPull, GhRepoDetail, GitHubContextResult } from "@/lib/integration-types";
import { Button, Card, ErrorNote, Spinner } from "../ui";
import { useApp } from "./AppShell";
import { bugFromDraft, changeFromDraft } from "./forms";

type Kind = "pulls" | "commits" | "issues";
type Lists = { pulls: GhPull[]; commits: GhCommit[]; issues: GhIssue[] };

const TABS: { id: Kind; label: string }[] = [
  { id: "pulls", label: "Pull requests" },
  { id: "commits", label: "Commits" },
  { id: "issues", label: "Issues" },
];

/** Browses a repository's recent PRs, commits, and issues (public repos need no token). */
export function RepoBrowser({ repo, selectedUrl }: { repo: GhRepoDetail; selectedUrl: string | null }) {
  const router = useRouter();
  const { setChangeForm, setBugForm, toast } = useApp();
  const [kind, setKind] = useState<Kind>("pulls");
  const [lists, setLists] = useState<Partial<Lists>>({});
  const [listError, setListError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (lists[kind] !== undefined || listError) return;
    let cancelled = false;
    api<Partial<Lists>>(`/api/github/${kind}?repo=${encodeURIComponent(repo.fullName)}`, { tokens: ["github"] })
      .then((data) => {
        if (!cancelled) setLists((prev) => ({ ...prev, [kind]: data[kind] ?? [] }));
      })
      .catch((e: unknown) => {
        if (!cancelled) setListError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [kind, lists, listError, repo.fullName]);

  async function pick(key: string, contextKind: "pull" | "commit" | "issue", ref: string) {
    setBusy(key);
    setError(null);
    try {
      const result = await api<GitHubContextResult>("/api/github/context", {
        method: "POST",
        body: { repo: repo.fullName, kind: contextKind, ref },
        tokens: ["github"],
      });
      if (result.kind === "issue") {
        setBugForm(bugFromDraft(result.bug));
        router.push("/rules/new");
        toast("Issue imported. Review it, then create the rule.");
      } else if (result.kind === "pull" || result.kind === "commit") {
        setChangeForm(changeFromDraft(result.change));
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const items = lists[kind];

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-lg font-semibold hover:underline">
              <GitHubMark size={18} />
              <span className="truncate">{repo.fullName}</span>
            </a>
            {repo.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{repo.description}</p>}
          </div>
          <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
            {repo.private ? "Private" : "Public"}
          </span>
        </div>
        <p className="mt-3 text-xs text-subtle">
          {[repo.language, `★ ${repo.stars.toLocaleString()}`, `default branch ${repo.defaultBranch}`].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="flex gap-1 border-b border-border px-3 pt-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={kind === t.id}
            onClick={() => {
              setListError(null);
              setKind(t.id);
            }}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              kind === t.id ? "border-fg text-fg" : "border-transparent text-muted hover:text-fg"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-3">
        <p className="px-2 pb-2 text-xs text-subtle">
          {kind === "issues" ? "Pick a bug report to turn it into a rule." : "Pick a change to check it against your rules."}
        </p>
        {error && (
          <div className="px-2 pb-2">
            <ErrorNote message={error} onDismiss={() => setError(null)} />
          </div>
        )}
        {listError ? (
          <div className="px-2 pb-2">
            <ErrorNote message={listError} onDismiss={() => setListError(null)} />
          </div>
        ) : items === undefined ? (
          <p className="flex items-center gap-2 px-2 py-6 text-sm text-muted">
            <Spinner /> Loading…
          </p>
        ) : items.length === 0 ? (
          <p className="px-2 py-6 text-sm text-muted">Nothing here yet.</p>
        ) : (
          <ul className="flex max-h-[560px] flex-col overflow-y-auto">
            {kind === "pulls" &&
              (items as GhPull[]).map((p) => (
                <Item
                  key={p.number}
                  title={p.title}
                  prefix={`#${p.number}`}
                  meta={`${p.merged ? "Merged" : p.draft ? "Draft" : p.state === "open" ? "Open" : "Closed"} · ${p.head} → ${p.base} · ${timeAgo(p.updatedAt)}`}
                  action="Select"
                  selected={selectedUrl === p.htmlUrl}
                  busy={busy === `pull-${p.number}`}
                  disabled={busy !== null}
                  onClick={() => pick(`pull-${p.number}`, "pull", String(p.number))}
                />
              ))}
            {kind === "commits" &&
              (items as GhCommit[]).map((c) => (
                <Item
                  key={c.sha}
                  title={c.message}
                  prefix={c.shortSha}
                  meta={`${c.author ?? "unknown"} · ${timeAgo(c.date)}`}
                  action="Select"
                  selected={selectedUrl === c.htmlUrl}
                  busy={busy === `commit-${c.sha}`}
                  disabled={busy !== null}
                  onClick={() => pick(`commit-${c.sha}`, "commit", c.sha)}
                />
              ))}
            {kind === "issues" &&
              (items as GhIssue[]).map((i) => (
                <Item
                  key={i.number}
                  title={i.title}
                  prefix={`#${i.number}`}
                  meta={`${i.state === "open" ? "Open" : "Closed"}${i.labels.length ? ` · ${i.labels.slice(0, 3).join(", ")}` : ""} · ${timeAgo(i.createdAt)}`}
                  action="Make rule"
                  selected={false}
                  busy={busy === `issue-${i.number}`}
                  disabled={busy !== null}
                  onClick={() => pick(`issue-${i.number}`, "issue", String(i.number))}
                />
              ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function Item({
  title,
  prefix,
  meta,
  action,
  selected,
  busy,
  disabled,
  onClick,
}: {
  title: string;
  prefix: string;
  meta: string;
  action: string;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <li className={`flex items-center gap-3 rounded-xl px-2 py-2.5 ${selected ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <span className="mr-1.5 font-mono text-xs text-subtle">{prefix}</span>
          {title}
        </p>
        <p className="truncate text-xs text-subtle">{meta}</p>
      </div>
      <Button size="sm" variant={selected ? "primary" : "secondary"} loading={busy} disabled={disabled && !busy} onClick={onClick}>
        {selected ? "Selected" : action}
      </Button>
    </li>
  );
}
