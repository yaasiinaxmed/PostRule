"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GitHubMark, NetlifyMark } from "@/components/logos";
import { Button } from "../ui";
import { useApp } from "./AppShell";
import { UrlForm } from "./UrlForm";

const EXAMPLES = ["netlify/cli", "withastro/astro", "vercel/next.js"];

const STEPS = [
  {
    n: "1",
    title: "Write down what broke",
    body: "Describe an incident or import a GitHub issue: what happened, why, and who it hurt.",
    href: "/rules/new",
    cta: "Add an incident",
  },
  {
    n: "2",
    title: "Get a rule you can test",
    body: "AI turns it into a rule with something that must always be true and a concrete way to check it, saved on Netlify.",
    href: "/rules",
    cta: "See your rules",
  },
  {
    n: "3",
    title: "Check changes before they ship",
    body: "Paste a pull request or commit, or pick a Netlify deploy. You get Safe, Needs review, or High risk, plus a checklist.",
    href: "/check",
    cta: "Check a change",
  },
];

export function HomePage() {
  const router = useRouter();
  const { evaluations, activeRules, dbReady, seed, seeding, openGitHub, openNetlify, loading } = useApp();
  const highRisk = evaluations.filter((e) => e.verdict === "HIGH_RISK").length;
  const empty = !loading && activeRules === 0;

  return (
    <div className="flex flex-col">
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center pb-16 pt-16 text-center sm:pt-24">
        <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Stop shipping the same bug twice.</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          PostRule turns past incidents into rules, then checks your pull requests, commits, and deploys against them before
          they ship.
        </p>

        <div className="mt-9 w-full max-w-2xl">
          <UrlForm size="lg" />
          <p className="mt-3 text-sm text-subtle">
            Paste any public GitHub repo, pull request, or commit. No sign-in needed.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-subtle">Try:</span>
            {EXAMPLES.map((repo) => (
              <Link
                key={repo}
                href={`/check?url=${encodeURIComponent(`https://github.com/${repo}`)}`}
                className="rounded-full border border-border px-3 py-1 font-mono text-xs text-muted hover:border-border-strong hover:text-fg"
              >
                {repo}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={openGitHub}
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left shadow-card transition-colors hover:border-border-strong"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2">
              <GitHubMark size={20} />
            </span>
            <span>
              <span className="block text-sm font-semibold">Private repository?</span>
              <span className="block text-sm text-muted">Connect GitHub</span>
            </span>
          </button>
          <button
            type="button"
            onClick={openNetlify}
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left shadow-card transition-colors hover:border-border-strong"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2">
              <NetlifyMark size={20} className="text-[#05BDBA]" />
            </span>
            <span>
              <span className="block text-sm font-semibold">Checking deploys?</span>
              <span className="block text-sm text-muted">Connect Netlify</span>
            </span>
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat value={activeRules} label="Active rules" />
        <Stat value={evaluations.length} label="Changes checked" />
        <Stat value={highRisk} label="High-risk changes caught" />
      </section>
      {empty && dbReady && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2 px-5 py-4 sm:flex-row">
          <p className="text-sm text-muted">
            No rules yet. Load six sample rules from realistic incidents to try PostRule right away.
          </p>
          <Button
            variant="secondary"
            size="sm"
            loading={seeding}
            onClick={async () => {
              if (await seed()) router.push("/rules");
            }}
          >
            Load sample data
          </Button>
        </div>
      )}

      <section className="py-20">
        <h2 className="text-center text-3xl font-semibold tracking-tight">How it works</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n} className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-card">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-ink">
                {step.n}
              </span>
              <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{step.body}</p>
              <Link href={step.href} className="mt-5 text-sm font-semibold text-link hover:underline">
                {step.cta} →
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-6 py-5 text-center shadow-card">
      <p className="text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-muted">{label}</p>
    </div>
  );
}
