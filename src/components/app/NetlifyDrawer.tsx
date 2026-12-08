"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NetlifyMark } from "@/components/logos";
import { api, errorMessage, timeAgo, useToken, writeToken } from "@/lib/client-api";
import type { ChangeDraft, NetlifyDeploy, NetlifySite, NetlifyUser } from "@/lib/integration-types";
import { Button, ErrorNote, Field, Input, Spinner } from "../ui";
import { useApp } from "./AppShell";
import { Drawer, ListButton, TokenNotice } from "./Drawer";
import { changeFromDraft } from "./forms";

type DeployFilter = "all" | "production" | "failed";

function deployTone(state: string): "ok" | "warn" | "bad" {
  if (state === "ready") return "ok";
  if (state === "error" || state === "rejected") return "bad";
  return "warn";
}

const TONE_DOT = { ok: "bg-safe", warn: "bg-review", bad: "bg-risk" } as const;

/** Connect Netlify (optional): browse sites and deploys, then check a deploy against the rulebook. */
export function NetlifyDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { setChangeForm, toast } = useApp();
  const token = useToken("netlify");
  const [tokenInput, setTokenInput] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [user, setUser] = useState<NetlifyUser | null>(null);
  const [sites, setSites] = useState<NetlifySite[] | null>(null);
  const [query, setQuery] = useState("");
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
    const q = query.trim().toLowerCase();
    return (sites ?? []).filter((s) => !q || s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)).slice(0, 60);
  }, [sites, query]);

  const filteredDeploys = useMemo(
    () =>
      (deploys ?? []).filter((d) =>
        filter === "production" ? d.context === "production" : filter === "failed" ? deployTone(d.state) === "bad" : true,
      ),
    [deploys, filter],
  );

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

  async function checkDeploy(deploy: NetlifyDeploy) {
    setBusyId(deploy.id);
    setError(null);
    try {
      const { change } = await api<{ change: ChangeDraft }>("/api/netlify/context", {
        method: "POST",
        body: { deployId: deploy.id },
        tokens: ["netlify", "github"],
      });
      setChangeForm(changeFromDraft(change));
      onClose();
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
    <Drawer open={open} onClose={onClose} title={token ? "Netlify" : "Connect Netlify"} icon={<NetlifyMark size={18} className="text-[#05BDBA]" />}>
      <div className="flex flex-col gap-5">
        {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

        {!token ? (
          <>
            <p className="text-sm leading-relaxed text-muted">
              Connect Netlify to see your projects and recent deploys (production, previews, and failed builds) and check
              any deploy against your rules. If the deploy came from GitHub, PostRule also reads the commit diff.
            </p>
            <ol className="flex flex-col gap-2 text-sm text-muted">
              <li>
                1.{" "}
                <a
                  href="https://app.netlify.com/user/applications#personal-access-tokens"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-link hover:underline"
                >
                  Create a personal access token ↗
                </a>
              </li>
              <li>2. Paste it below.</li>
            </ol>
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
            <Button variant="primary" onClick={connect} loading={connecting} disabled={!tokenInput.trim()}>
              Connect Netlify
            </Button>
            <TokenNotice service="Netlify" />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
              {user ? (
                <span className="text-sm font-semibold">{user.name ?? user.slug ?? "Netlify account"}</span>
              ) : (
                <span className="flex items-center gap-2 text-sm text-muted">
                  <Spinner /> Connecting…
                </span>
              )}
              <Button size="sm" variant="ghost" onClick={disconnect}>
                Disconnect
              </Button>
            </div>

            {!site ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Choose a project</p>
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" />
                {sites === null ? (
                  <p className="flex items-center gap-2 py-4 text-sm text-muted">
                    <Spinner /> Loading projects…
                  </p>
                ) : (
                  <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                    {filteredSites.length === 0 && <p className="px-3 py-4 text-sm text-muted">No projects match.</p>}
                    {filteredSites.map((s) => (
                      <ListButton
                        key={s.id}
                        title={s.name}
                        meta={`${s.url.replace(/^https?:\/\//, "")} · ${timeAgo(s.updatedAt)}`}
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
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <button type="button" className="text-sm text-link hover:underline" onClick={() => setSite(null)}>
                    ← All projects
                  </button>
                  {repoHref && (
                    <button
                      type="button"
                      className="text-sm text-link hover:underline"
                      onClick={() => {
                        onClose();
                        router.push(`/check?url=${encodeURIComponent(repoHref)}`);
                      }}
                    >
                      Open linked repo
                    </button>
                  )}
                </div>
                <div>
                  <p className="font-semibold">{site.name}</p>
                  <p className="text-xs text-subtle">{site.url.replace(/^https?:\/\//, "")}</p>
                </div>
                <div className="flex gap-1 rounded-full bg-surface-2 p-1" role="tablist" aria-label="Filter deploys">
                  {(["all", "production", "failed"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      role="tab"
                      aria-selected={filter === f}
                      onClick={() => setFilter(f)}
                      className={`flex-1 rounded-full px-3 py-1 text-xs font-medium capitalize ${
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
                  <p className="rounded-xl border border-dashed border-border-strong px-3 py-6 text-center text-sm text-muted">
                    No deploys match this filter.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {filteredDeploys.map((d) => (
                      <li key={d.id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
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
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}
