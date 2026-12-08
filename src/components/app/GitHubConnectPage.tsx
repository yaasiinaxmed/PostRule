"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GitHubMark } from "@/components/logos";
import { api, errorMessage, timeAgo } from "@/lib/client-api";
import type { GhRepo, GhUser } from "@/lib/integration-types";
import { Button, ButtonLink, Card, ErrorNote, Input, PageHeader, Spinner } from "../ui";
import { useApp } from "./AppShell";
import { ConnectPanel, ListButton } from "./connect";

/** Only same-origin paths are honored as a return destination. */
export function safeNext(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/connect") ? value : null;
}

/**
 * Connect GitHub (optional): needed only for private repositories and higher API limits.
 * Picking a repository opens it in the Check page's repo browser.
 */
export function GitHubConnectPage() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { githubConnected: connected, oauth, signIn, disconnect: disconnectProvider } = useApp();
  const [viewer, setViewer] = useState<GhUser | null>(null);
  const [repos, setRepos] = useState<GhRepo[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!connected || viewer) return;
    let cancelled = false;
    Promise.all([api<{ user: GhUser }>("/api/github/me"), api<{ repos: GhRepo[] }>("/api/github/repos")])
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
  }, [connected, viewer]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (repos ?? []).filter((r) => !q || r.fullName.toLowerCase().includes(q)).slice(0, 100);
  }, [repos, query]);

  function disconnect() {
    void disconnectProvider("github");
    setViewer(null);
    setRepos(null);
    setError(null);
  }

  return (
    <div>
      <PageHeader
        title="GitHub"
        description="Public repositories work without connecting. Connect GitHub to check private repositories and pick from your own repos."
        actions={
          next && connected ? (
            <ButtonLink href={next} variant="primary">
              Continue where you left off
            </ButtonLink>
          ) : undefined
        }
      />
      {error && (
        <div className="mb-5">
          <ErrorNote message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {!connected ? (
        <Card className="mx-auto max-w-lg p-6">
          <ConnectPanel
            service="GitHub"
            icon={<GitHubMark size={18} />}
            intro={
              <>
                Sign in once and PostRule can open your <strong className="text-fg">private</strong> repositories, pull requests, and
                commits.
              </>
            }
            permissions={["See your repositories", "Read pull requests, commits, and issues"]}
            available={oauth.github}
            onSignIn={() => signIn("github", next ?? "/connect/github")}
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr] lg:items-start">
          <Card className="flex flex-col gap-4 p-5">
            {viewer ? (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={viewer.avatarUrl} alt="" width={44} height={44} className="rounded-full border border-border" />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{viewer.name ?? viewer.login}</p>
                  <p className="truncate text-sm text-muted">@{viewer.login}</p>
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Spinner /> Connecting…
              </p>
            )}
            <p className="flex items-center gap-2 text-sm text-safe">
              <span className="h-2 w-2 rounded-full bg-safe" aria-hidden /> Connected
            </p>
            <Button variant="secondary" onClick={disconnect}>
              Disconnect
            </Button>
            <p className="text-xs leading-relaxed text-subtle">
              You can also paste any repo, pull request, or commit URL on the{" "}
              <Link href="/check" className="text-link hover:underline">
                Check a change
              </Link>{" "}
              page.
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Your repositories</h2>
                <p className="text-sm text-muted">Pick one to browse its pull requests, commits, and issues.</p>
              </div>
              <div className="sm:w-64">
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search repositories" aria-label="Search repositories" type="search" />
              </div>
            </div>
            {repos === null ? (
              <p className="flex items-center gap-2 p-5 text-sm text-muted">
                <Spinner /> Loading repositories…
              </p>
            ) : filtered.length === 0 ? (
              <p className="p-5 text-sm text-muted">No repositories match.</p>
            ) : (
              <div className="divide-y divide-border">
                {filtered.map((r) => (
                  <ListButton
                    key={r.fullName}
                    title={r.fullName}
                    meta={`${r.private ? "Private" : "Public"} · updated ${timeAgo(r.updatedAt)}`}
                    onClick={() => router.push(`/check?url=${encodeURIComponent(`https://github.com/${r.fullName}`)}`)}
                    trailing={<span className="text-subtle">→</span>}
                  />
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
