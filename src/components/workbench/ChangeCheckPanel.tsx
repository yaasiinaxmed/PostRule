"use client";

import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/client-api";
import type { GitHubContextResult } from "@/lib/integration-types";
import type { EvaluationRecord, StatusReport } from "@/lib/types";
import { Button, Card, EmptyState, ErrorNote, Field, Input, TextArea } from "../ui";
import { EvaluationView } from "./EvaluationView";
import { changeFromDraft, EMPTY_CHANGE, EXAMPLE_CHANGE, type ChangeForm } from "./forms";

const SOURCE_LABEL: Record<ChangeForm["source"], string> = {
  manual: "Manual",
  github_url: "GitHub URL",
  github_pr: "GitHub pull request",
  github_commit: "GitHub commit",
  netlify_deploy: "Netlify deploy",
  seed: "Sample",
};

export function ChangeCheckPanel({
  form,
  setForm,
  aiMode,
  dbReady,
  activeRules,
  githubConnected,
  netlifyConnected,
  onOpenGitHub,
  onOpenNetlify,
  onEvaluated,
}: {
  form: ChangeForm;
  setForm: (f: ChangeForm) => void;
  aiMode: StatusReport["ai"]["mode"] | null;
  dbReady: boolean;
  activeRules: number;
  githubConnected: boolean;
  netlifyConnected: boolean;
  onOpenGitHub?: () => void;
  onOpenNetlify?: () => void;
  onEvaluated: (evaluation: EvaluationRecord) => void;
}) {
  const [url, setUrl] = useState("");
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationRecord | null>(null);

  const update = (patch: Partial<ChangeForm>) => setForm({ ...form, ...patch });

  async function loadUrl() {
    if (!url.trim()) return;
    setLoadingUrl(true);
    setError(null);
    try {
      const data = await api<GitHubContextResult>("/api/github/context", {
        method: "POST",
        body: { url: url.trim() },
        tokens: ["github"],
      });
      if (data.kind === "issue") {
        setError("That link is an issue — turn it into a rule under “Bug → Rule” instead.");
        return;
      }
      setForm(changeFromDraft(data.change));
      setUrl("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoadingUrl(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { evaluation } = await api<{ evaluation: EvaluationRecord }>("/api/evaluate", {
        method: "POST",
        body: {
          title: form.title,
          summary: form.summary,
          diff: form.diff,
          source: form.source === "seed" ? "manual" : form.source,
          sourceUrl: form.sourceUrl,
          context: form.context,
        },
      });
      setResult(evaluation);
      onEvaluated(evaluation);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <Card className="p-5">
        <div className="mb-5">
          <h2 className="text-lg font-semibold">Check a proposed change</h2>
          <p className="mt-1 text-sm text-ink-300">
            PostRule loads your active rules from Netlify Database and asks Netlify AI Gateway whether this change repeats a
            past incident. Every verdict is saved to the audit log.
          </p>
        </div>

        <div className="mb-5 rounded-lg border border-line bg-ink-900 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-400">Load a change (optional)</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/pull/123 or …/commit/<sha>"
              aria-label="GitHub pull request or commit URL"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void loadUrl();
                }
              }}
            />
            <Button onClick={loadUrl} loading={loadingUrl} disabled={!url.trim()}>
              Load
            </Button>
          </div>
          {(onOpenGitHub || onOpenNetlify) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {onOpenGitHub && (
                <Button size="sm" variant="ghost" className="border border-line" onClick={onOpenGitHub}>
                  <GitHubGlyph /> {githubConnected ? "Pick a PR or commit" : "Connect GitHub"}
                </Button>
              )}
              {onOpenNetlify && (
                <Button size="sm" variant="ghost" className="border border-line" onClick={onOpenNetlify}>
                  <NetlifyGlyph /> {netlifyConnected ? "Pick a Netlify deploy" : "Connect Netlify"}
                </Button>
              )}
            </div>
          )}
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          {form.source !== "manual" && (
            <div className="flex flex-col gap-1 rounded-md border border-teal-400/30 bg-teal-950/40 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-teal-300">
                  {SOURCE_LABEL[form.source]}
                  {form.sourceUrl && (
                    <>
                      {" · "}
                      <a href={form.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                        open ↗
                      </a>
                    </>
                  )}
                  {Object.entries(form.context)
                    .filter(([, v]) => v !== null && v !== "")
                    .slice(0, 4)
                    .map(([k, v]) => ` · ${k}: ${v}`)
                    .join("")}
                </span>
                <button type="button" className="shrink-0 text-ink-300 hover:text-ink-50" onClick={() => setForm(EMPTY_CHANGE)}>
                  Clear
                </button>
              </div>
              {form.truncationNote && <span className="text-review">{form.truncationNote}</span>}
            </div>
          )}
          <Field label="Change title">
            <Input value={form.title} onChange={(e) => update({ title: e.target.value })} required minLength={3} maxLength={300} placeholder="Add CDN caching to the cart API" />
          </Field>
          <Field label="Summary" hint="What changes and why">
            <TextArea value={form.summary} onChange={(e) => update({ summary: e.target.value })} rows={4} maxLength={10000} placeholder="PR description, deploy notes, or a plain-language summary" />
          </Field>
          <Field label="Diff" hint={`${form.diff.length.toLocaleString()} / 80,000 chars`}>
            <TextArea
              value={form.diff}
              onChange={(e) => update({ diff: e.target.value })}
              rows={8}
              maxLength={80000}
              className="font-mono text-xs"
              placeholder="Paste a unified diff or the relevant snippets (optional)"
            />
          </Field>

          {error && <ErrorNote message={error} onDismiss={() => setError(null)} />}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" loading={submitting} disabled={!dbReady || aiMode === "unavailable"}>
              Check against {activeRules} active rule{activeRules === 1 ? "" : "s"}
            </Button>
            <Button variant="ghost" onClick={() => setForm(EXAMPLE_CHANGE)}>
              Fill example
            </Button>
          </div>
          {activeRules === 0 && dbReady && (
            <p className="text-xs text-review">No active rules yet — create one from a bug or seed sample data first.</p>
          )}
        </form>
      </Card>

      <div className="flex flex-col gap-4">
        {submitting ? (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="text-teal-300">
              <SpinnerLarge />
            </span>
            <p className="font-medium">Evaluating against {activeRules} stored rules…</p>
            <p className="text-sm text-ink-400">
              {aiMode === "offline_heuristic" ? "Running the offline keyword engine." : "Netlify AI Gateway is reviewing the change."}
            </p>
          </Card>
        ) : result ? (
          <Card className="p-5">
            <p className="mb-3 truncate text-xs text-ink-400">{result.title}</p>
            <EvaluationView key={result.id} evaluation={result} />
          </Card>
        ) : (
          <EmptyState title="Verdict appears here">
            You&apos;ll get <span className="font-mono text-safe">SAFE</span>,{" "}
            <span className="font-mono text-review">NEEDS_REVIEW</span>, or{" "}
            <span className="font-mono text-risk">HIGH_RISK</span> with the matched rules, findings, and a pre-ship
            checklist. Try{" "}
            <button type="button" className="text-teal-400 hover:text-teal-300" onClick={() => setForm(EXAMPLE_CHANGE)}>
              the example migration
            </button>
            .
          </EmptyState>
        )}
      </div>
    </div>
  );
}

function SpinnerLarge() {
  return (
    <svg className="pr-spin h-8 w-8" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function GitHubGlyph({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

export function NetlifyGlyph({ className = "h-3.5 w-3.5" }: { className?: string }) {
  // Simple diamond glyph in Netlify teal for the Netlify integration (not the Netlify logo).
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 1.5 14.5 8 8 14.5 1.5 8 8 1.5Z" stroke="#00C7B7" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M5.5 8h5" stroke="#2CE8D7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
