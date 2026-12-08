"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Wordmark } from "@/components/brand/BrandMark";
import { api, errorMessage, useToken } from "@/lib/client-api";
import type { EvaluationRecord, RuleRecord, StatusReport } from "@/lib/types";
import { Button } from "../ui";
import { AuditPanel } from "./AuditPanel";
import { BugToRulePanel } from "./BugToRulePanel";
import { ChangeCheckPanel } from "./ChangeCheckPanel";
import { GitHubGlyph, NetlifyGlyph } from "./ChangeCheckPanel";
import { bugFromDraft, changeFromDraft, EMPTY_BUG, EMPTY_CHANGE, type BugForm, type ChangeForm } from "./forms";
import { GitHubDrawer } from "./GitHubDrawer";
import { NetlifyDrawer } from "./NetlifyDrawer";
import { RulebookPanel } from "./RulebookPanel";

type Tab = "rule" | "check" | "rulebook" | "audit";

interface WorkbenchData {
  status: StatusReport;
  rules: RuleRecord[] | null;
  evaluations: EvaluationRecord[] | null;
}

async function loadWorkbenchData(): Promise<WorkbenchData> {
  const status = await api<StatusReport>("/api/status");
  if (!status.database.connected) return { status, rules: null, evaluations: null };
  const [r, e] = await Promise.all([
    api<{ rules: RuleRecord[] }>("/api/rules"),
    api<{ evaluations: EvaluationRecord[] }>("/api/evaluations"),
  ]);
  return { status, rules: r.rules, evaluations: e.evaluations };
}

interface Toast {
  id: number;
  tone: "ok" | "error";
  text: string;
}

export function Workbench() {
  const [tab, setTab] = useState<Tab>("rule");
  const [status, setStatus] = useState<StatusReport | null>(null);
  const [rules, setRules] = useState<RuleRecord[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [bugForm, setBugForm] = useState<BugForm>(EMPTY_BUG);
  const [changeForm, setChangeForm] = useState<ChangeForm>(EMPTY_CHANGE);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [drawer, setDrawer] = useState<"github" | "netlify" | null>(null);
  const [githubKind, setGithubKind] = useState<"issues" | "pulls" | "commits">("pulls");
  const githubConnected = Boolean(useToken("github"));
  const netlifyConnected = Boolean(useToken("netlify"));
  const closeDrawer = useCallback(() => setDrawer(null), []);

  function openGitHub(kind: "issues" | "pulls" | "commits") {
    setGithubKind(kind);
    setDrawer("github");
  }

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  const apply = useCallback((data: WorkbenchData) => {
    setStatus(data.status);
    if (data.rules) setRules(data.rules);
    if (data.evaluations) setEvaluations(data.evaluations);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      apply(await loadWorkbenchData());
    } catch (error) {
      setLoading(false);
      toast(errorMessage(error), "error");
    }
  }, [apply, toast]);

  useEffect(() => {
    let cancelled = false;
    loadWorkbenchData()
      .then((data) => {
        if (!cancelled) apply(data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoading(false);
        toast(errorMessage(error), "error");
      });
    return () => {
      cancelled = true;
    };
  }, [apply, toast]);

  const dbReady = Boolean(status?.database.connected);
  const activeRules = rules.filter((r) => r.active).length;

  async function seed() {
    setSeeding(true);
    try {
      const result = await api<{ rulesCreated: number; evaluationsCreated: number }>("/api/seed", { method: "POST" });
      toast(
        result.rulesCreated + result.evaluationsCreated > 0
          ? `Seeded ${result.rulesCreated} rules and ${result.evaluationsCreated} audit entries.`
          : "Sample data is already loaded.",
      );
      await refresh();
      setTab("rulebook");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      setSeeding(false);
    }
  }

  async function toggleRule(id: string, active: boolean) {
    try {
      const { rule } = await api<{ rule: RuleRecord }>(`/api/rules/${id}`, { method: "PATCH", body: { active } });
      setRules((list) => list.map((r) => (r.id === id ? rule : r)));
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  }

  async function deleteRule(id: string) {
    try {
      await api(`/api/rules/${id}`, { method: "DELETE" });
      setRules((list) => list.filter((r) => r.id !== id));
      toast("Rule deleted.");
    } catch (error) {
      toast(errorMessage(error), "error");
    }
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "rule", label: "Bug → Rule" },
    { id: "check", label: "Check a change" },
    { id: "rulebook", label: "Rulebook", count: rules.length },
    { id: "audit", label: "Audit history", count: evaluations.length },
  ];

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-ink-900/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="rounded-md" aria-label="PostRule home">
            <Wordmark />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPills status={status} />
            <Button size="sm" onClick={() => openGitHub(tab === "rule" ? "issues" : "pulls")}>
              <GitHubGlyph />
              {githubConnected ? "GitHub" : "Connect GitHub"}
              {githubConnected && <span className="h-1.5 w-1.5 rounded-full bg-teal-300" aria-label="connected" />}
            </Button>
            <Button size="sm" onClick={() => setDrawer("netlify")}>
              <NetlifyGlyph />
              {netlifyConnected ? "Netlify" : "Connect Netlify"}
              {netlifyConnected && <span className="h-1.5 w-1.5 rounded-full bg-teal-300" aria-label="connected" />}
            </Button>
            <Link href="/brand" className="rounded-md px-2 py-1.5 text-sm text-ink-300 hover:text-ink-50">
              Brand
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 sm:px-6">
        <section className="grid gap-6 py-8 lg:grid-cols-[1.6fr_1fr] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">Incident memory for shipping teams</p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              Every incident becomes a rule.
              <br />
              <span className="text-ink-300">Every change gets checked against it.</span>
            </h1>
            <p className="mt-3 max-w-2xl text-ink-300">
              PostRule turns past bugs and postmortems into auditable, testable rules in Netlify Database, then uses Netlify
              AI Gateway to flag pull requests, commits, and deploys that would repeat them.
            </p>
          </div>
          <div className="rounded-xl border border-line bg-ink-850 p-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Stat label="Active rules" value={activeRules} />
              <Stat label="Checks run" value={evaluations.length} />
              <Stat label="High risk caught" value={evaluations.filter((e) => e.verdict === "HIGH_RISK").length} accent />
            </div>
            <Button variant="primary" className="mt-4 w-full" onClick={seed} loading={seeding} disabled={!dbReady}>
              Seed sample data
            </Button>
            <p className="mt-2 text-center text-xs text-ink-400">No login needed — loads 6 rules and 2 audit entries.</p>
          </div>
        </section>

        {status && !status.database.connected && (
          <div className="mb-5 rounded-lg border border-review/40 bg-review-bg px-4 py-3 text-sm text-review">
            <strong className="font-semibold">Netlify Database unavailable.</strong> {status.database.message}
          </div>
        )}
        {status?.ai.mode === "offline_heuristic" && (
          <div className="mb-5 rounded-lg border border-line bg-ink-850 px-4 py-3 text-sm text-ink-300">
            <strong className="font-semibold text-ink-50">Local mode:</strong> {status.ai.message}
          </div>
        )}
        {status?.ai.mode === "unavailable" && (
          <div className="mb-5 rounded-lg border border-review/40 bg-review-bg px-4 py-3 text-sm text-review">
            <strong className="font-semibold">AI Gateway unavailable.</strong> {status.ai.message}
          </div>
        )}

        <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Workbench sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
                tab === t.id ? "border-teal-400 text-ink-50" : "border-transparent text-ink-400 hover:text-ink-50"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span className="rounded-full bg-ink-800 px-1.5 py-0.5 font-mono text-[10px] text-ink-300">{t.count}</span>
              )}
            </button>
          ))}
        </nav>

        <div hidden={tab !== "rule"}>
          <BugToRulePanel
            form={bugForm}
            setForm={setBugForm}
            aiMode={status?.ai.mode ?? null}
            dbReady={dbReady}
            githubConnected={githubConnected}
            onOpenGitHub={() => openGitHub("issues")}
            onRuleCreated={(rule) => {
              setRules((list) => [rule, ...list]);
              toast("Rule saved to Netlify Database.");
            }}
            onGoCheck={() => setTab("check")}
          />
        </div>
        <div hidden={tab !== "check"}>
          <ChangeCheckPanel
            form={changeForm}
            setForm={setChangeForm}
            aiMode={status?.ai.mode ?? null}
            dbReady={dbReady}
            activeRules={activeRules}
            githubConnected={githubConnected}
            netlifyConnected={netlifyConnected}
            onOpenGitHub={() => openGitHub("pulls")}
            onOpenNetlify={() => setDrawer("netlify")}
            onEvaluated={(evaluation) => setEvaluations((list) => [evaluation, ...list])}
          />
        </div>
        <div hidden={tab !== "rulebook"}>
          <RulebookPanel
            rules={rules}
            loading={loading}
            onToggle={toggleRule}
            onDelete={deleteRule}
            onSeed={seed}
            seeding={seeding}
            onCreate={() => setTab("rule")}
          />
        </div>
        <div hidden={tab !== "audit"}>
          <AuditPanel evaluations={evaluations} loading={loading} onCheck={() => setTab("check")} />
        </div>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-400 sm:px-6">
          <span>PostRule · built on Netlify Database + Netlify AI Gateway</span>
          <span>Tokens you connect stay in this browser tab and are never stored.</span>
        </div>
      </footer>

      <GitHubDrawer
        open={drawer === "github"}
        onClose={closeDrawer}
        kind={githubKind}
        onKindChange={setGithubKind}
        onUseBug={(bug) => {
          setBugForm(bugFromDraft(bug));
          setTab("rule");
          toast("Issue loaded — review the fields, then synthesize the rule.");
        }}
        onUseChange={(change) => {
          setChangeForm(changeFromDraft(change));
          setTab("check");
          toast("Change loaded — run the check when ready.");
        }}
      />
      <NetlifyDrawer
        open={drawer === "netlify"}
        onClose={closeDrawer}
        onUseChange={(change) => {
          setChangeForm(changeFromDraft(change));
          setTab("check");
          toast("Deploy loaded — run the check when ready.");
        }}
      />

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-lg ${
              t.tone === "ok" ? "border-teal-400/40 bg-ink-800 text-ink-50" : "border-risk/40 bg-risk-bg text-risk"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <p className={`text-2xl font-semibold ${accent ? "text-risk" : "text-ink-50"}`}>{value}</p>
      <p className="text-[11px] uppercase tracking-wider text-ink-400">{label}</p>
    </div>
  );
}

function StatusPills({ status }: { status: StatusReport | null }) {
  if (!status) {
    return <span className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-400">Checking services…</span>;
  }
  const db = status.database.connected;
  const ai = status.ai.mode;
  const aiTone =
    ai === "netlify_ai_gateway" || ai === "custom_gateway" ? "ok" : ai === "offline_heuristic" ? "warn" : "bad";
  const aiLabel =
    ai === "netlify_ai_gateway"
      ? "AI Gateway"
      : ai === "custom_gateway"
        ? "AI (custom key)"
        : ai === "offline_heuristic"
          ? "AI offline"
          : "AI unavailable";
  return (
    <>
      <Pill tone={db ? "ok" : "bad"} label={db ? "Netlify DB" : "DB offline"} title={status.database.message} />
      <Pill tone={aiTone} label={aiLabel} title={status.ai.message} />
    </>
  );
}

function Pill({ tone, label, title }: { tone: "ok" | "warn" | "bad"; label: string; title: string }) {
  const dot = tone === "ok" ? "bg-teal-300" : tone === "warn" ? "bg-review" : "bg-risk";
  return (
    <span title={title} className="flex items-center gap-1.5 rounded-full border border-line bg-ink-850 px-2.5 py-1 text-xs text-ink-300">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
