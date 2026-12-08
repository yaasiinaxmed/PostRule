"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NetlifyMark } from "@/components/logos";
import { api, errorMessage, timeAgo } from "@/lib/client-api";
import type { ChangeDraft, NetlifyDeploy, NetlifySite, NetlifyUser } from "@/lib/integration-types";
import { Button, ButtonLink, Card, EmptyState, ErrorNote, Input, PageHeader, Spinner } from "../ui";
import { useApp } from "./AppShell";
import { ConnectPanel, ListButton } from "./connect";
import { changeFromDraft } from "./forms";
import { safeNext } from "./GitHubConnectPage";

type DeployFilter = "all" | "production" | "failed";

function deployTone(state: string): "ok" | "warn" | "bad" {
  if (state === "ready") return "ok";
  if (state === "error" || state === "rejected") return "bad";
  return "warn";
}

const TONE_DOT = { ok: "bg-safe", warn: "bg-review", bad: "bg-risk" } as const;

/** Connect Netlify (optional): pick a project, then check any of its deploys against your rules. */
export function NetlifyConnectPage() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { setChangeForm, toast, netlifyConnected: connected, oauth, signIn, disconnect: disconnectProvider } = useApp();
  const [user, setUser] = useState<NetlifyUser | null>(null);
  const [sites, setSites] = useState<NetlifySite[] | null>(null);
  const [query, setQuery] = useState("");
  const [site, setSite] = useState<NetlifySite | null>(null);
  const [deploys, setDeploys] = useState<NetlifyDeploy[] | null>(null);
  const [filter, setFilter] = useState<DeployFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!connected || user) return;
    let cancelled = false;
    Promise.all([
      api<{ user: NetlifyUser }>("/api/netlify/me"),
      api<{ sites: NetlifySite[] }>("/api/netlify/sites"),
    ])
      .then(([me, s]) => {
        if (cancelled) return;
        setUser(me.user);
        setSites(s.sites);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [connected, user]);

  useEffect(() => {
    if (!site || deploys !== null) return;
    let cancelled = false;
    api<{ deploys: NetlifyDeploy[] }>(`/api/netlify/deploys?siteId=${encodeURIComponent(site.id)}`)
      .then((d) => {
        if (!cancelled) setDeploys(d.deploys);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setDeploys([]);
        setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [site, deploys]);

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (sites ?? []).filter((s) => !q || s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)).slice(0, 100);
  }, [sites, query]);

  const filteredDeploys = useMemo(
    () =>
      (deploys ?? []).filter((d) =>
        filter === "production" ? d.context === "production" : filter === "failed" ? deployTone(d.state) === "bad" : true,
      ),
    [deploys, filter],
  );

  function disconnect() {
    void disconnectProvider("netlify");
    setUser(null);
    setSites(null);
    setSite(null);
    setDeploys(null);
    setError(null);
  }

  async function checkDeploy(deploy: NetlifyDeploy) {
    setBusyId(deploy.id);
    setError(null);
    try {
      const { change } = await api<{ change: ChangeDraft }>("/api/netlify/context", {
        method: "POST",
        body: { deployId: deploy.id },
      });
      setChangeForm(changeFromDraft(change));
      router.push("/check");
      toast("Deploy loaded. Review it, then run the check.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  const repoHref = site?.repoUrl && /github\.com\//.test(site.repoUrl) ? site.repoUrl : null;

  return (
    <div>
      <PageHeader
        title="Netlify"
        description="Connect Netlify to pick a project and check any deploy (production, preview, or failed) against your rules."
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
            service="Netlify"
            icon={<NetlifyMark size={18} />}
            intro="Sign in once to see your projects and their deploys. If a deploy came from GitHub, PostRule also reads its commit diff."
            permissions={["See your projects", "Read your deploys and their commits"]}
            available={oauth.netlify}
            onSignIn={() => signIn("netlify", next ?? "/connect/netlify")}
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr] lg:items-start">
          <div className="flex flex-col gap-4">
            <Card className="flex items-center justify-between gap-3 p-4">
              {user ? (
                <div className="min-w-0">
                  <p className="truncate font-semibold">{user.name ?? user.slug ?? "Netlify account"}</p>
                  <p className="flex items-center gap-1.5 text-xs text-safe">
                    <span className="h-1.5 w-1.5 rounded-full bg-safe" aria-hidden /> Connected
                  </p>
                </div>
              ) : (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Spinner /> Connecting…
                </p>
              )}
              <Button size="sm" variant="secondary" onClick={disconnect}>
                Disconnect
              </Button>
            </Card>

            <Card className="overflow-hidden">
              <div className="flex flex-col gap-2 border-b border-border p-4">
                <h2 className="font-semibold">Projects</h2>
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" type="search" />
              </div>
              {sites === null ? (
                <p className="flex items-center gap-2 p-4 text-sm text-muted">
                  <Spinner /> Loading projects…
                </p>
              ) : filteredSites.length === 0 ? (
                <p className="p-4 text-sm text-muted">No projects match.</p>
              ) : (
                <div className="max-h-[560px] divide-y divide-border overflow-y-auto">
                  {filteredSites.map((s) => (
                    <ListButton
                      key={s.id}
                      title={s.name}
                      meta={`${s.url.replace(/^https?:\/\//, "")} · ${timeAgo(s.updatedAt)}`}
                      active={site?.id === s.id}
                      onClick={() => {
                        setSite(s);
                        setDeploys(null);
                        setFilter("all");
                      }}
                      trailing={<span className="text-subtle">→</span>}
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>

          {!site ? (
            <EmptyState title="Pick a project">Its recent deploys show up here, ready to check against your rules.</EmptyState>
          ) : (
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold">{site.name}</h2>
                  <a href={site.url} target="_blank" rel="noreferrer" className="text-sm text-link hover:underline">
                    {site.url.replace(/^https?:\/\//, "")} ↗
                  </a>
                </div>
                {repoHref && (
                  <ButtonLink href={`/check?url=${encodeURIComponent(repoHref)}`} size="sm">
                    Open linked repo
                  </ButtonLink>
                )}
              </div>
              <div className="flex flex-col gap-3 p-5">
                <div className="flex w-fit gap-1 rounded-full bg-surface-2 p-1" role="tablist" aria-label="Filter deploys">
                  {(["all", "production", "failed"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      role="tab"
                      aria-selected={filter === f}
                      onClick={() => setFilter(f)}
                      className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${
                        filter === f ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                {deploys === null ? (
                  <p className="flex items-center gap-2 py-4 text-sm text-muted">
                    <Spinner /> Loading deploys…
                  </p>
                ) : filteredDeploys.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-strong px-3 py-8 text-center text-sm text-muted">
                    No deploys match this filter.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {filteredDeploys.map((d) => (
                      <li key={d.id} className="flex items-center gap-3 rounded-xl border border-border px-4 py-3">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[deployTone(d.state)]}`} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {d.title || `${d.branch ?? "Deploy"}${d.commitRef ? ` @ ${d.commitRef.slice(0, 7)}` : ""}`}
                          </p>
                          <p className="truncate text-xs text-subtle">
                            {[d.state, d.context?.replace(/-/g, " "), d.branch, timeAgo(d.createdAt)].filter(Boolean).join(" · ")}
                          </p>
                          {d.errorMessage && <p className="truncate text-xs text-risk">{d.errorMessage}</p>}
                        </div>
                        <Button size="sm" variant="primary" loading={busyId === d.id} disabled={busyId !== null} onClick={() => checkDeploy(d)}>
                          Check
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
