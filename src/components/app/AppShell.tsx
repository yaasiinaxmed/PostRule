"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Wordmark } from "@/components/brand/BrandMark";
import { GitHubMark, NetlifyMark, NetlifyWordmark } from "@/components/logos";
import { api, errorMessage, type Provider } from "@/lib/client-api";
import type { IntegrationSession } from "@/lib/integration-types";
import type { EvaluationRecord, RuleRecord, StatusReport } from "@/lib/types";
import { buttonClass } from "../ui";
import { EMPTY_BUG, EMPTY_CHANGE, type BugForm, type ChangeForm } from "./forms";
import { ThemeSwitcher } from "./ThemeSwitcher";

interface Toast {
  id: number;
  tone: "ok" | "error";
  text: string;
}

interface AppState {
  status: StatusReport | null;
  rules: RuleRecord[];
  evaluations: EvaluationRecord[];
  loading: boolean;
  dbReady: boolean;
  activeRules: number;
  seeding: boolean;
  refresh: () => Promise<void>;
  seed: () => Promise<boolean>;
  toggleRule: (id: string, active: boolean) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  deleteEvaluation: (id: string) => Promise<void>;
  addRule: (rule: RuleRecord) => void;
  addEvaluation: (evaluation: EvaluationRecord) => void;
  bugForm: BugForm;
  setBugForm: (f: BugForm) => void;
  changeForm: ChangeForm;
  setChangeForm: (f: ChangeForm) => void;
  githubConnected: boolean;
  netlifyConnected: boolean;
  /** Which "Continue with …" sign-ins this deployment offers. */
  oauth: Record<Provider, boolean>;
  /** Sends the browser to the provider's consent screen, then back to `next` (default: the current page). */
  signIn: (provider: Provider, next?: string) => void;
  disconnect: (provider: Provider) => Promise<void>;
  /** Opens the Connect GitHub page, returning here afterwards. */
  openGitHub: () => void;
  openNetlify: () => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
}

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppShell>.");
  return ctx;
}

interface AppData {
  status: StatusReport;
  rules: RuleRecord[] | null;
  evaluations: EvaluationRecord[] | null;
}

async function loadAppData(): Promise<AppData> {
  const status = await api<StatusReport>("/api/status");
  if (!status.database.connected) return { status, rules: null, evaluations: null };
  const [r, e] = await Promise.all([
    api<{ rules: RuleRecord[] }>("/api/rules"),
    api<{ evaluations: EvaluationRecord[] }>("/api/evaluations"),
  ]);
  return { status, rules: r.rules, evaluations: e.evaluations };
}

const NO_SESSION: IntegrationSession = {
  github: { available: false, connected: false },
  netlify: { available: false, connected: false },
};

const PROVIDER_LABEL: Record<Provider, string> = { github: "GitHub", netlify: "Netlify" };

/** Turns the ?connected / ?auth_error flag the sign-in callback adds into a message. */
function signInOutcome(search: string): { provider: Provider; ok: boolean; text: string } | null {
  const params = new URLSearchParams(search);
  const connected = params.get("connected");
  if (connected === "github" || connected === "netlify") {
    return { provider: connected, ok: true, text: `${PROVIDER_LABEL[connected]} connected.` };
  }
  const failure = params.get("auth_error");
  if (!failure) return null;
  const provider: Provider = failure.startsWith("netlify") ? "netlify" : "github";
  const name = PROVIDER_LABEL[provider];
  const text = failure.endsWith("_not_configured")
    ? `Sign in with ${name} isn't set up on this site yet.`
    : failure.endsWith("_denied")
      ? `${name} access wasn't granted.`
      : failure.endsWith("_state")
        ? "The sign-in expired. Please try again."
        : `Couldn't finish connecting ${name}. Please try again.`;
  return { provider, ok: false, text };
}

const NAV = [
  { href: "/check", label: "Check a change" },
  { href: "/rules", label: "Rules" },
  { href: "/history", label: "History" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<StatusReport | null>(null);
  const [rules, setRules] = useState<RuleRecord[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [bugForm, setBugForm] = useState<BugForm>(EMPTY_BUG);
  const [changeForm, setChangeForm] = useState<ChangeForm>(EMPTY_CHANGE);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [session, setSession] = useState<IntegrationSession>(NO_SESSION);
  const githubConnected = session.github.connected;
  const netlifyConnected = session.netlify.connected;

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const apply = useCallback((data: AppData) => {
    setStatus(data.status);
    if (data.rules) setRules(data.rules);
    if (data.evaluations) setEvaluations(data.evaluations);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      apply(await loadAppData());
    } catch (error) {
      setLoading(false);
      toast(errorMessage(error), "error");
    }
  }, [apply, toast]);

  useEffect(() => {
    let cancelled = false;
    loadAppData()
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

  useEffect(() => {
    let cancelled = false;
    api<IntegrationSession>("/api/auth/session")
      .then((data) => {
        if (cancelled) return;
        setSession(data);
        const outcome = signInOutcome(window.location.search);
        if (!outcome) return;
        const url = new URL(window.location.href);
        url.searchParams.delete("connected");
        url.searchParams.delete("auth_error");
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
        toast(outcome.text, outcome.ok ? "ok" : "error");
      })
      .catch(() => {
        // A failed session check just leaves GitHub and Netlify shown as not connected.
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const signIn = useCallback((provider: Provider, nextPath?: string) => {
    const next = nextPath ?? window.location.pathname + window.location.search;
    // Full-page navigation: the start route redirects to the provider's consent screen.
    window.location.assign(new URL(`/api/auth/${provider}/start?next=${encodeURIComponent(next)}`, window.location.origin).href);
  }, []);

  const disconnect = useCallback(
    async (provider: Provider) => {
      setSession((s) => ({ ...s, [provider]: { ...s[provider], connected: false } }));
      try {
        await api(`/api/auth/${provider}/logout`, { method: "POST" });
      } catch (error) {
        toast(errorMessage(error), "error");
      }
    },
    [toast],
  );

  const seed = useCallback(async () => {
    setSeeding(true);
    try {
      const result = await api<{ rulesCreated: number; evaluationsCreated: number }>("/api/seed", { method: "POST" });
      toast(
        result.rulesCreated + result.evaluationsCreated > 0
          ? `Added ${result.rulesCreated} sample rules and ${result.evaluationsCreated} sample checks.`
          : "Sample data is already loaded.",
      );
      await refresh();
      return true;
    } catch (error) {
      toast(errorMessage(error), "error");
      return false;
    } finally {
      setSeeding(false);
    }
  }, [refresh, toast]);

  const toggleRule = useCallback(
    async (id: string, active: boolean) => {
      try {
        const { rule } = await api<{ rule: RuleRecord }>(`/api/rules/${id}`, { method: "PATCH", body: { active } });
        setRules((list) => list.map((r) => (r.id === id ? rule : r)));
      } catch (error) {
        toast(errorMessage(error), "error");
      }
    },
    [toast],
  );

  const deleteRule = useCallback(
    async (id: string) => {
      try {
        await api(`/api/rules/${id}`, { method: "DELETE" });
        setRules((list) => list.filter((r) => r.id !== id));
        toast("Rule deleted.");
      } catch (error) {
        toast(errorMessage(error), "error");
      }
    },
    [toast],
  );

  const deleteEvaluation = useCallback(
    async (id: string) => {
      try {
        await api(`/api/evaluations/${id}`, { method: "DELETE" });
        setEvaluations((list) => list.filter((e) => e.id !== id));
        toast("Check removed from history.");
      } catch (error) {
        toast(errorMessage(error), "error");
      }
    },
    [toast],
  );

  const openConnect = useCallback(
    (provider: Provider) => {
      const here = window.location.pathname + window.location.search;
      const next = here === "/" || here.startsWith("/connect") ? "" : `?next=${encodeURIComponent(here)}`;
      router.push(`/connect/${provider}${next}`);
    },
    [router],
  );

  const value = useMemo<AppState>(
    () => ({
      status,
      rules,
      evaluations,
      loading,
      dbReady: Boolean(status?.database.connected),
      activeRules: rules.filter((r) => r.active).length,
      seeding,
      refresh,
      seed,
      toggleRule,
      deleteRule,
      deleteEvaluation,
      addRule: (rule) => setRules((list) => [rule, ...list]),
      addEvaluation: (evaluation) => setEvaluations((list) => [evaluation, ...list]),
      bugForm,
      setBugForm,
      changeForm,
      setChangeForm,
      githubConnected,
      netlifyConnected,
      oauth: { github: session.github.available, netlify: session.netlify.available },
      signIn,
      disconnect,
      openGitHub: () => openConnect("github"),
      openNetlify: () => openConnect("netlify"),
      toast,
    }),
    [status, rules, evaluations, loading, seeding, refresh, seed, toggleRule, deleteRule, deleteEvaluation, bugForm, changeForm, githubConnected, netlifyConnected, session, signIn, disconnect, openConnect, toast],
  );

  return (
    <AppContext.Provider value={value}>
      <div className="flex min-h-full flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-4 sm:px-6">
            <Link href="/" className="rounded-md" aria-label="PostRule home">
              <Wordmark />
            </Link>
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {NAV.map((item) => (
                <NavLink key={item.href} href={item.href} label={item.label} active={pathname.startsWith(item.href)} />
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <ConnectLink
                href="/connect/github"
                label="GitHub"
                connected={githubConnected}
                active={pathname.startsWith("/connect/github")}
                icon={<GitHubMark size={15} />}
              />
              <ConnectLink
                href="/connect/netlify"
                label="Netlify"
                connected={netlifyConnected}
                active={pathname.startsWith("/connect/netlify")}
                icon={<NetlifyMark size={15} className="text-[#05BDBA]" />}
              />
            </div>
          </div>
          <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 md:hidden" aria-label="Main">
            {NAV.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} active={pathname.startsWith(item.href)} />
            ))}
          </nav>
        </header>

        {status && <ServiceBanner status={status} />}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 sm:px-6">{children}</main>

        <footer className="border-t border-border bg-surface">
          {/* Extra bottom space keeps footer controls clear of Netlify's floating "Powered by Netlify" badge. */}
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-24 pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <a href="https://www.netlify.com" target="_blank" rel="noreferrer" className="flex items-center gap-2 text-fg" aria-label="Built on Netlify">
              <span className="text-muted">Built on</span>
              <NetlifyWordmark height={18} markColor="#05BDBA" />
            </a>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <ServiceDot
                label={status?.database.backend === "blobs" ? "Netlify Blobs" : "Netlify Database"}
                ok={status ? status.database.connected : null}
                title={status?.database.message}
              />
              <ServiceDot
                label={AI_LABEL[status?.ai.mode ?? "netlify_ai_gateway"]}
                ok={status ? status.ai.configured : null}
                warn={status?.ai.mode === "offline_heuristic"}
                title={status?.ai.message}
              />
              <ThemeSwitcher />
            </div>
          </div>
        </footer>
      </div>


      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-card ${
              t.tone === "ok" ? "border-border bg-surface text-fg" : "border-risk/30 bg-risk-bg text-risk"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
        active ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {label}
    </Link>
  );
}

const AI_LABEL: Record<StatusReport["ai"]["mode"], string> = {
  netlify_ai_gateway: "Netlify AI Gateway",
  custom_gateway: "Anthropic",
  openai: "OpenAI",
  offline_heuristic: "Offline AI (local)",
  unavailable: "AI not configured",
};

function ConnectLink({
  href,
  label,
  connected,
  active,
  icon,
}: {
  href: string;
  label: string;
  connected: boolean;
  active: boolean;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={connected ? `${label} connected` : `Connect ${label}`}
      className={buttonClass("secondary", "sm", active ? "bg-surface-2" : "")}
    >
      {icon}
      <span className="hidden sm:inline">{connected ? label : `Connect ${label}`}</span>
      {connected && <span className="h-1.5 w-1.5 rounded-full bg-safe" aria-hidden />}
    </Link>
  );
}

function ServiceDot({ label, ok, warn = false, title }: { label: string; ok: boolean | null; warn?: boolean; title?: string }) {
  const color = ok === null ? "bg-subtle" : ok ? "bg-safe" : warn ? "bg-review" : "bg-risk";
  return (
    <span className="flex items-center gap-1.5" title={title}>
      <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden />
      {label}
    </span>
  );
}

function ServiceBanner({ status }: { status: StatusReport }) {
  let text: string | null = null;
  let tone = "border-review/30 bg-review-bg text-review";
  if (!status.database.connected) text = status.database.message;
  else if (status.ai.mode === "unavailable") text = status.ai.message;
  else if (status.ai.mode === "offline_heuristic") {
    text = "Local mode: no AI Gateway credentials, so checks use a simple offline keyword match. Run `netlify dev` on a linked site to use Netlify AI Gateway.";
    tone = "border-border bg-surface-2 text-muted";
  }
  if (!text) return null;
  return (
    <div className={`border-b px-4 py-2 text-center text-[13px] ${tone}`} role="status">
      {text}
    </div>
  );
}
