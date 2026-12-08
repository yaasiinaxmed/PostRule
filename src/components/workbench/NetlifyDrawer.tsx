"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorMessage, timeAgo, useToken, writeToken } from "@/lib/client-api";
import type { ChangeDraft, NetlifyDeploy, NetlifySite, NetlifyUser } from "@/lib/integration-types";
import { Button, EmptyState, ErrorNote, Field, Input, Spinner } from "../ui";
import { NetlifyGlyph } from "./ChangeCheckPanel";
import { Drawer, TokenNotice } from "./Drawer";
import { Row } from "./GitHubDrawer";

type DeployFilter = "all" | "production" | "failed";

function deployTone(state: string): "ok" | "warn" | "bad" {
  if (state === "ready") return "ok";
  if (state === "error" || state === "rejected") return "bad";
  return "warn";
}

export function NetlifyDrawer({
  open,
  onClose,
  onUseChange,
}: {
  open: boolean;
  onClose: () => void;
  onUseChange: (change: ChangeDraft) => void;
}) {
  const token = useToken("netlify");
  const [tokenInput, setTokenInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [user, setUser] = useState<NetlifyUser | null>(null);
  const [sites, setSites] = useState<NetlifySite[] | null>(null);
  const [siteQuery, setSiteQuery] = useState("");
  const [site, setSite] = useState<NetlifySite | null>(null);
  const [deploys, setDeploys] = useState<NetlifyDeploy[] | null>(null);
  const [filter, setFilter] = useState<DeployFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token || user) return;
    let cancelled = false;
    Promise.all([
      api<{ user: NetlifyUser }>("/api/netlify/me", { tokens: ["netlify"] }),
      api<{ sites: NetlifySite[] }>("/api/netlify/sites", { tokens: ["netlify"] }),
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
  }, [open, token, user]);

  useEffect(() => {
    if (!open || !site || deploys !== null) return;
    let cancelled = false;
    api<{ deploys: NetlifyDeploy[] }>(`/api/netlify/deploys?siteId=${encodeURIComponent(site.id)}`, { tokens: ["netlify"] })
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
  }, [open, site, deploys]);

  const filteredSites = useMemo(() => {
    const q = siteQuery.trim().toLowerCase();
    return (sites ?? []).filter((s) => !q || s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)).slice(0, 60);
  }, [sites, siteQuery]);

  const filteredDeploys = useMemo(() => {
    return (deploys ?? []).filter((d) =>
      filter === "production" ? d.context === "production" : filter === "failed" ? deployTone(d.state) === "bad" : true,
    );
  }, [deploys, filter]);

  async function connect() {
    const value = tokenInput.trim();
    if (!value) return;
    setConnecting(true);
    setError(null);
    writeToken("netlify", value);
    try {
      const [me, s] = await Promise.all([
        api<{ user: NetlifyUser }>("/api/netlify/me", { tokens: ["netlify"] }),
        api<{ sites: NetlifySite[] }>("/api/netlify/sites", { tokens: ["netlify"] }),
      ]);
      setUser(me.user);
      setSites(s.sites);
      setTokenInput("");
    } catch (e) {
      writeToken("netlify", null);
      setError(errorMessage(e));
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    writeToken("netlify", null);
    setUser(null);
    setSites(null);
    setSite(null);
    setDeploys(null);
  }

  function selectSite(next: NetlifySite) {
    setSite(next);
    setDeploys(null);
    setFilter("all");
  }

  async function use(deploy: NetlifyDeploy) {
    setBusyId(deploy.id);
    setError(null);
    try {
      const { change } = await api<{ change: ChangeDraft }>("/api/netlify/context", {
        method: "POST",
        body: { deployId: deploy.id },
        tokens: ["netlify", "github"],
      });
      onUseChange(change);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title="Netlify" icon={<NetlifyGlyph className="h-4 w-4" />}>
      <div className="flex flex-col gap-5">
        {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

        {!token ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-ink-300">
              Connect Netlify to browse your sites and recent deploys — production, previews, and failed builds — and check
              any deploy against your rulebook. When a deploy links to a GitHub commit, PostRule pulls its diff too.
            </p>
            <Field label="Personal access token">
              <Input
                type="password"
                autoComplete="off"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="nfp_…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void connect();
                }}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={connect} loading={connecting} disabled={!tokenInput.trim()}>
                Connect Netlify
              </Button>
              <a
                href="https://app.netlify.com/user/applications#personal-access-tokens"
                target="_blank"
                rel="noreferrer"
                className="text-sm text-teal-400 hover:text-teal-300"
              >
                Create a token ↗
              </a>
            </div>
            <TokenNotice service="Netlify" />
          </section>
        ) : (
          <>
            <section className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink-850 px-3 py-2.5">
              {user ? (
                <span className="text-sm">
                  Connected as <span className="font-semibold">{user.name ?? user.slug ?? "Netlify user"}</span>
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

            <section className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Sites</p>
              <Input value={siteQuery} onChange={(e) => setSiteQuery(e.target.value)} placeholder="Filter sites…" aria-label="Filter sites" />
              {sites === null ? (
                <p className="flex items-center gap-2 py-3 text-sm text-ink-400">
                  <Spinner /> Loading sites…
                </p>
              ) : (
                <ul className="max-h-56 overflow-y-auto rounded-lg border border-line">
                  {filteredSites.length === 0 && <li className="px-3 py-3 text-sm text-ink-400">No sites match.</li>}
                  {filteredSites.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => selectSite(s)}
                        className={`flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2 text-left text-sm last:border-b-0 hover:bg-ink-800 ${
                          site?.id === s.id ? "bg-ink-800 text-teal-300" : ""
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{s.name}</span>
                          <span className="block truncate text-xs text-ink-400">{s.url.replace(/^https?:\/\//, "")}</span>
                        </span>
                        <span className="shrink-0 text-xs text-ink-400">{timeAgo(s.updatedAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {site && (
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold">{site.name} · deploys</p>
                  <div className="flex rounded-md border border-line bg-ink-850 p-0.5" role="tablist">
                    {(["all", "production", "failed"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        role="tab"
                        aria-selected={filter === f}
                        onClick={() => setFilter(f)}
                        className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                          filter === f ? "bg-ink-700 text-ink-50" : "text-ink-400 hover:text-ink-50"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                {deploys === null ? (
                  <p className="flex items-center gap-2 py-3 text-sm text-ink-400">
                    <Spinner /> Loading deploys…
                  </p>
                ) : filteredDeploys.length === 0 ? (
                  <EmptyState title="No deploys match this filter" />
                ) : (
                  <ul className="flex flex-col gap-2">
                    {filteredDeploys.map((d) => (
                      <Row
                        key={d.id}
                        tone={deployTone(d.state)}
                        title={d.title || `${d.branch ?? "deploy"}${d.commitRef ? `@${d.commitRef.slice(0, 7)}` : ""}`}
                        meta={[
                          d.state,
                          d.context?.replace(/-/g, " "),
                          d.branch && d.commitRef ? `${d.branch}@${d.commitRef.slice(0, 7)}` : d.branch,
                          d.errorMessage ? `error: ${d.errorMessage}` : null,
                          timeAgo(d.createdAt),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        href={d.deployUrl}
                        action="Check deploy"
                        busy={busyId === d.id}
                        disabled={busyId !== null}
                        onClick={() => use(d)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}
