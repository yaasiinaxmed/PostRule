"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { GitHubMark } from "@/components/logos";
import { api, errorMessage } from "@/lib/client-api";
import type { GitHubContextResult } from "@/lib/integration-types";
import type { RuleRecord } from "@/lib/types";
import { Button, ButtonLink, Card, EmptyState, ErrorNote, Field, Input, PageHeader, TextArea } from "../ui";
import { useApp } from "./AppShell";
import { bugFromDraft, EMPTY_BUG, EXAMPLE_BUG, type BugForm } from "./forms";
import { RuleCard } from "./RuleCard";

export function NewRulePage() {
  const { bugForm: form, setBugForm: setForm, addRule, dbReady, status, githubConnected, openGitHub } = useApp();
  const [issueUrl, setIssueUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<RuleRecord | null>(null);
  const aiMode = status?.ai.mode ?? null;

  const update = (patch: Partial<BugForm>) => setForm({ ...form, ...patch });

  async function importIssue(event: FormEvent) {
    event.preventDefault();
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
        setError("That link isn't an issue. Paste repos, pull requests, and commits on the Check a change page.");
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
      addRule(rule);
      setForm(EMPTY_BUG);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="pt-8 text-sm">
        <Link href="/rules" className="text-muted hover:text-fg">
          ← Rules
        </Link>
      </div>
      <PageHeader
        title="Add an incident"
        description="Describe something that broke. PostRule turns it into a rule with a clear invariant and a way to verify it."
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <form onSubmit={importIssue}>
              <label htmlFor="issue-url" className="text-sm font-semibold">
                Start from a GitHub issue <span className="font-normal text-subtle">· optional</span>
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <Input
                  id="issue-url"
                  value={issueUrl}
                  onChange={(e) => setIssueUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo/issues/123"
                  spellCheck={false}
                />
                <Button type="submit" loading={importing} disabled={!issueUrl.trim()}>
                  Import
                </Button>
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
                Public issues work without signing in.
                <button type="button" onClick={openGitHub} className="flex items-center gap-1 font-medium text-link hover:underline">
                  <GitHubMark size={12} />
                  {githubConnected ? "Browse your repos" : "Connect GitHub for private repos"}
                </button>
              </p>
            </form>
          </Card>

          <Card className="p-5">
            <form onSubmit={submit} className="flex flex-col gap-4">
              {form.sourceUrl && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-soft px-3 py-2 text-sm">
                  <a href={form.sourceUrl} target="_blank" rel="noreferrer" className="truncate text-link hover:underline">
                    Imported from {form.sourceUrl.replace("https://github.com/", "")}
                  </a>
                  <button type="button" className="shrink-0 text-muted hover:text-fg" onClick={() => update({ source: "manual", sourceUrl: null })}>
                    Unlink
                  </button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
                <Field label="Title">
                  <Input value={form.title} onChange={(e) => update({ title: e.target.value })} placeholder="Checkout outage after cache change" required minLength={3} maxLength={200} />
                </Field>
                <Field label="Area" hint="optional">
                  <Input value={form.area} onChange={(e) => update({ area: e.target.value })} placeholder="checkout" maxLength={120} />
                </Field>
              </div>
              <Field label="What happened">
                <TextArea
                  value={form.whatHappened}
                  onChange={(e) => update({ whatHappened: e.target.value })}
                  rows={5}
                  required
                  minLength={10}
                  maxLength={8000}
                  placeholder="What broke, how you noticed, how long it lasted"
                />
              </Field>
              <Field label="Root cause" hint="optional">
                <TextArea value={form.rootCause} onChange={(e) => update({ rootCause: e.target.value })} rows={3} maxLength={8000} placeholder="Why it happened, and why nothing caught it" />
              </Field>
              <Field label="Impact" hint="optional">
                <Input value={form.impact} onChange={(e) => update({ impact: e.target.value })} maxLength={2000} placeholder="Who was affected and for how long" />
              </Field>

              {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" variant="primary" size="lg" loading={submitting} disabled={!dbReady || aiMode === "unavailable"}>
                  Create rule
                </Button>
                <Button variant="ghost" onClick={() => setForm(EXAMPLE_BUG)}>
                  Use an example
                </Button>
                {(form.title || form.whatHappened) && (
                  <Button variant="ghost" onClick={() => setForm(EMPTY_BUG)}>
                    Clear
                  </Button>
                )}
              </div>
              {!dbReady && status && <p className="text-xs text-review">The database isn&apos;t connected, so rules can&apos;t be saved yet.</p>}
              {aiMode === "unavailable" && <p className="text-xs text-review">AI isn&apos;t available on this deploy yet.</p>}
            </form>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          {created ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-safe">Rule created</p>
                <div className="flex gap-2">
                  <ButtonLink href="/rules" size="sm">
                    All rules
                  </ButtonLink>
                  <ButtonLink href="/check" size="sm" variant="primary">
                    Check a change
                  </ButtonLink>
                </div>
              </div>
              <RuleCard rule={created} highlight />
            </>
          ) : (
            <EmptyState title="Your new rule will show here">
              It includes what must always be true, how to verify it, a severity, and tags used to match future changes.
            </EmptyState>
          )}
          <div className="rounded-2xl bg-surface-2 p-5 text-sm">
            <p className="font-semibold">Tips for a useful rule</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>Describe the kind of mistake, not just this one case.</li>
              <li>Mention the files, services, or settings involved.</li>
              <li>Say what would have caught it earlier.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
