"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GitHubMark } from "@/components/logos";
import { api, errorMessage, timeAgo, useToken, writeToken } from "@/lib/client-api";
import type { GhRepo, GhUser } from "@/lib/integration-types";
import { Button, ErrorNote, Field, Input, Spinner } from "../ui";
import { Drawer, ListButton, TokenNotice } from "./Drawer";

/**
 * Connect GitHub (optional): only needed for private repositories and higher API limits.
 * Picking a repository opens it in the Check page's repo browser.
 */
export function GitHubDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const token = useToken("github");
  const [tokenInput, setTokenInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [viewer, setViewer] = useState<GhUser | null>(null);
  const [repos, setRepos] = useState<GhRepo[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token || viewer) return;
    let cancelled = false;
    Promise.all([
      api<{ user: GhUser }>("/api/github/me", { tokens: ["github"] }),
      api<{ repos: GhRepo[] }>("/api/github/repos", { tokens: ["github"] }),
    ])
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (repos ?? []).filter((r) => !q || r.fullName.toLowerCase().includes(q)).slice(0, 60);
  }, [repos, query]);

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
  }

  function openRepo(fullName: string) {
    onClose();
    router.push(`/check?url=${encodeURIComponent(`https://github.com/${fullName}`)}`);
  }

  return (
    <Drawer open={open} onClose={onClose} title={token ? "GitHub" : "Connect GitHub"} icon={<GitHubMark size={18} />}>
      <div className="flex flex-col gap-5">
        {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

        {!token ? (
          <>
            <p className="text-sm leading-relaxed text-muted">
              Public repositories work without connecting. Connect GitHub to check <strong className="text-fg">private</strong>{" "}
              repositories and get higher API limits.
            </p>
            <ol className="flex flex-col gap-2 text-sm text-muted">
              <li>
                1.{" "}
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-link hover:underline"
                >
                  Create a fine-grained token ↗
                </a>
              </li>
              <li>2. Give it read-only access to Contents, Issues, and Pull requests.</li>
              <li>3. Paste it below.</li>
            </ol>
            <Field label="Personal access token">
              <Input
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="github_pat_…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void connect();
                }}
              />
            </Field>
            <Button variant="primary" onClick={connect} loading={connecting} disabled={!tokenInput.trim()}>
              Connect GitHub
            </Button>
            <TokenNotice service="GitHub" />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              {viewer ? (
                <span className="flex items-center gap-2 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={viewer.avatarUrl} alt="" width={24} height={24} className="rounded-full" />
                  <span className="font-semibold">@{viewer.login}</span>
                </span>
              ) : (
                <span className="flex items-center gap-2 text-sm text-muted">
                  <Spinner /> Connecting…
                </span>
              )}
              <Button size="sm" variant="ghost" onClick={disconnect}>
                Disconnect
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">Choose a repository</p>
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search repositories" aria-label="Search repositories" />
              {repos === null ? (
                <p className="flex items-center gap-2 py-4 text-sm text-muted">
                  <Spinner /> Loading repositories…
                </p>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {filtered.length === 0 && <p className="px-3 py-4 text-sm text-muted">No repositories match.</p>}
                  {filtered.map((r) => (
                    <ListButton
                      key={r.fullName}
                      title={r.fullName}
                      meta={`${r.private ? "Private" : "Public"} · updated ${timeAgo(r.updatedAt)}`}
                      onClick={() => openRepo(r.fullName)}
                      trailing={<span className="text-subtle">→</span>}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
