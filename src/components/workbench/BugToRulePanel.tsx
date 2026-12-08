"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { GitHubContextResult } from "@/lib/integration-types";
import type { RuleRecord, StatusReport } from "@/lib/types";
import { Button, Card, EmptyState, ErrorNote, Field, Input, TextArea } from "../ui";
import { bugFromDraft, EMPTY_BUG, EXAMPLE_BUG, type BugForm } from "./forms";
import { RuleCard } from "./RuleCard";

export function BugToRulePanel({
  form,
  setForm,
  aiMode,
  dbReady,
  githubConnected,
  onOpenGitHub,
  onRuleCreated,
  onGoCheck,
}: {
  form: BugForm;
  setForm: (f: BugForm) => void;
  aiMode: StatusReport["ai"]["mode"] | null;
  dbReady: boolean;
  githubConnected: boolean;
  onOpenGitHub?: () => void;
  onRuleCreated: (rule: RuleRecord) => void;
  onGoCheck: () => void;
}) {
  const [issueUrl, setIssueUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<RuleRecord | null>(null);

  const update = (patch: Partial<BugForm>) => setForm({ ...form, ...patch });

  async function importIssue() {
    if (!issueUrl.trim()) return;
    setImporting(true);
    setError(null);
    try {
      const result = await api<GitHubContextResult>("/api/github/context", {
        method: "POST",
        body: { url: issueUrl.trim() },
        tokens: ["github"],
      });
      if (result.kind !== "issue") {
        setError("That link is a pull request or commit — paste it under “Check a change” instead.");
        return;
      }
      setForm(bugFromDraft(result.bug));
      setIssueUrl("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setImporting(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { rule } = await api<{ rule: RuleRecord }>("/api/rules/synthesize", { method: "POST", body: form });
      setCreated(rule);
      onRuleCreated(rule);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  const submitLabel =
    aiMode === "offline_heuristic" ? "Generate rule (offline heuristic)" : "Synthesize rule with Netlify AI Gateway";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="text-lg font-semibold">Past bug or incident → rule</h2>
          <p className="mt-1 text-sm text-ink-300">
            Describe what broke. Netlify AI Gateway turns it into a rule with an invariant and a verification check,
            stored with the bug in Netlify Database.
          </p>
        </div>

        <div className="mb-5 rounded-lg border border-line bg-ink-900 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Start from a GitHub issue (optional)</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={issueUrl}
              onChange={(e) => setIssueUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/issues/123"
              aria-label="GitHub issue URL"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void importIssue();
                }
              }}
            />
            <Button onClick={importIssue} loading={importing} disabled={!issueUrl.trim()}>
              Import
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
            <span>Public issues work without signing in.</span>
            {onOpenGitHub && (
              <button type="button" onClick={onOpenGitHub} className="text-teal-400 hover:text-teal-300">
                {githubConnected ? "Browse your repo issues →" : "Connect GitHub to browse issues →"}
              </button>
            )}
          </div>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          {form.sourceUrl && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-teal-400/30 bg-teal-950/40 px-3 py-2 text-xs">
              <span className="truncate text-teal-300">
                Imported from{" "}
                <a href={form.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                  {form.sourceUrl.replace("https://github.com/", "")}
                </a>
              </span>
              <button type="button" className="text-ink-300 hover:text-ink-50" onClick={() => update({ source: "manual", sourceUrl: null })}>
                Unlink
              </button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Title">
              <Input value={form.title} onChange={(e) => update({ title: e.target.value })} placeholder="Checkout outage after cache change" required minLength={3} maxLength={200} />
            </Field>
            <Field label="Affected area / service">
              <Input value={form.area} onChange={(e) => update({ area: e.target.value })} placeholder="checkout / edge cache" maxLength={120} />
            </Field>
          </div>
          <Field label="What happened" hint="Timeline, symptoms">
            <TextArea value={form.whatHappened} onChange={(e) => update({ whatHappened: e.target.value })} rows={4} required minLength={10} maxLength={8000} placeholder="What broke, how it was noticed, how long it lasted…" />
          </Field>
          <Field label="Root cause">
            <TextArea value={form.rootCause} onChange={(e) => update({ rootCause: e.target.value })} rows={3} maxLength={8000} placeholder="Why it happened and why existing checks missed it" />
          </Field>
          <Field label="Impact">
            <Input value={form.impact} onChange={(e) => update({ impact: e.target.value })} maxLength={2000} placeholder="Users affected, duration, data or money involved" />
          </Field>

          {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" loading={submitting} disabled={!dbReady || aiMode === "unavailable"}>
              {submitLabel}
            </Button>
            <Button variant="ghost" onClick={() => setForm(EXAMPLE_BUG)}>
              Fill example
            </Button>
            <Button variant="ghost" onClick={() => setForm(EMPTY_BUG)}>
              Clear
            </Button>
          </div>
          {!dbReady && <p className="text-xs text-review">Netlify Database is not connected — rules can&apos;t be saved yet.</p>}
          {aiMode === "unavailable" && <p className="text-xs text-review">Netlify AI Gateway is not active on this deploy yet.</p>}
        </form>
      </Card>

      <div className="flex flex-col gap-4">
        {created ? (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-teal-300">✓ Rule saved to Netlify Database</p>
              <Button size="sm" variant="primary" onClick={onGoCheck}>
                Check a change against it →
              </Button>
            </div>
            <RuleCard rule={created} highlight />
          </>
        ) : (
          <EmptyState title="Your generated rule appears here">
            Each rule has a statement, an assertable invariant, a severity, and a concrete verification check. Try{" "}
            <button type="button" className="text-teal-400 hover:text-teal-300" onClick={() => setForm(EXAMPLE_BUG)}>
              the example incident
            </button>
            .
          </EmptyState>
        )}
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">What makes a good PostRule</p>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-300">
            <li>• Generalizes the class of mistake, not just this one incident.</li>
            <li>• States an invariant you could assert in a test, lint, or CI check.</li>
            <li>• Carries tags future changes will mention, so checks can match it.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
