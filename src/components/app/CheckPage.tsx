"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { GitHubMark, NetlifyMark } from "@/components/logos";
import { api, ApiError, errorMessage } from "@/lib/client-api";
import type { GhRepoDetail, GitHubContextResult } from "@/lib/integration-types";
import type { EvaluationRecord } from "@/lib/types";
import { Button, ButtonLink, Card, EmptyState, ErrorNote, Field, Input, Notice, PageHeader, Spinner, TextArea } from "../ui";
import { useApp } from "./AppShell";
import { EvaluationView } from "./EvaluationView";
import { bugFromDraft, changeFromDraft, EMPTY_CHANGE, EXAMPLE_CHANGE, type ChangeForm } from "./forms";
import { RepoBrowser } from "./RepoBrowser";
import { UrlForm } from "./UrlForm";

export function CheckPage() {
  const url = useSearchParams().get("url")?.trim() ?? "";
  // Re-mount per URL so resolution state starts fresh for each pasted link.
  return <CheckWorkspace key={url} url={url} />;
}

interface ResolveError {
  message: string;
  status: number;
}

function CheckWorkspace({ url }: { url: string }) {
  const router = useRouter();
  const { changeForm, setChangeForm, setBugForm, addEvaluation, activeRules, dbReady, status, githubConnected, openGitHub, openNetlify, toast } =
    useApp();
  const [repo, setRepo] = useState<GhRepoDetail | null>(null);
  const [resolved, setResolved] = useState(!url);
  const [resolveError, setResolveError] = useState<ResolveError | null>(null);
  const [manual, setManual] = useState(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationRecord | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    api<GitHubContextResult>("/api/github/context", { method: "POST", body: { url }, tokens: ["github"] })
      .then((data) => {
        if (cancelled) return;
        if (data.kind === "repo") {
          setRepo(data.repo);
        } else if (data.kind === "issue") {
          setBugForm(bugFromDraft(data.bug));
          toast("That's an issue. Turn it into a rule here.");
          router.replace("/rules/new");
          return;
        } else {
          setChangeForm(changeFromDraft(data.change));
        }
        setResolved(true);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setResolveError({ message: errorMessage(e), status: e instanceof ApiError ? e.status : 0 });
        setResolved(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url, router, setBugForm, setChangeForm, toast]);

  const hasChange = manual || changeForm.title.trim() !== "" || changeForm.summary.trim() !== "";
  const aiUnavailable = status?.ai.mode === "unavailable";

  async function runCheck() {
    setRunning(true);
    setRunError(null);
    try {
      const { evaluation } = await api<{ evaluation: EvaluationRecord }>("/api/evaluate", {
        method: "POST",
        body: {
          title: changeForm.title,
          summary: changeForm.summary,
          diff: changeForm.diff,
          source: changeForm.source === "seed" ? "manual" : changeForm.source,
          sourceUrl: changeForm.sourceUrl,
          context: changeForm.context,
        },
      });
      setResult(evaluation);
      addEvaluation(evaluation);
    } catch (e) {
      setRunError(errorMessage(e));
    } finally {
      setRunning(false);
    }
  }

  const editor = (
    <ChangeEditor
      form={changeForm}
      setForm={(f) => {
        setChangeForm(f);
        setResult(null);
      }}
      onRun={runCheck}
      running={running}
      disabled={!dbReady || aiUnavailable}
      activeRules={activeRules}
      error={runError}
      onDismissError={() => setRunError(null)}
      onClear={() => {
        setChangeForm(EMPTY_CHANGE);
        setManual(false);
        setResult(null);
      }}
    />
  );

  const resultPanel = running ? (
    <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Spinner className="h-7 w-7 text-link" />
      <p className="font-semibold">Checking against {activeRules} rules…</p>
      <p className="text-sm text-muted">
        {status?.ai.mode === "offline_heuristic"
          ? "Running the offline keyword check."
          : `${status?.ai.mode === "netlify_ai_gateway" ? "Netlify AI Gateway" : "AI"} (${status?.ai.model ?? "model"}) is reviewing the change.`}
      </p>
    </Card>
  ) : result ? (
    <Card className="p-6">
      <EvaluationView key={result.id} evaluation={result} />
    </Card>
  ) : null;

  return (
    <div>
      <PageHeader
        title="Check a change"
        description="Paste a GitHub repo, pull request, or commit. Pick from your own repos and deploys by connecting GitHub or Netlify."
      />
      <UrlForm initial={url} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <button
          type="button"
          className="font-medium text-link hover:underline"
          onClick={() => {
            setManual(true);
            setRepo(null);
            if (!changeForm.title) setChangeForm({ ...EMPTY_CHANGE });
          }}
        >
          Write a change by hand
        </button>
        <button type="button" className="flex items-center gap-1.5 font-medium text-link hover:underline" onClick={openGitHub}>
          <GitHubMark size={14} /> {githubConnected ? "Pick one of your repos" : "Private repo? Connect GitHub"}
        </button>
        <button type="button" className="flex items-center gap-1.5 font-medium text-link hover:underline" onClick={openNetlify}>
          <NetlifyMark size={14} className="text-[#05BDBA]" /> Pick a Netlify deploy
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        {!resolved && (
          <Card className="flex items-center gap-3 p-5 text-sm text-muted">
            <Spinner /> Looking up {url}…
          </Card>
        )}
        {resolveError && (
          <Notice tone={resolveError.status === 404 ? "warn" : "error"} onDismiss={() => setResolveError(null)}>
            <p>{resolveError.message}</p>
            {resolveError.status === 404 && !githubConnected && (
              <Button size="sm" variant="secondary" className="mt-3" onClick={openGitHub}>
                <GitHubMark size={14} /> Connect GitHub
              </Button>
            )}
          </Notice>
        )}
        {activeRules === 0 && dbReady && (
          <Notice tone="warn">
            You don&apos;t have any active rules yet, so every change will pass.{" "}
            <ButtonLink href="/rules" size="sm" variant="secondary" className="ml-1">
              Add rules
            </ButtonLink>
          </Notice>
        )}
      </div>

      {repo ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
          <RepoBrowser repo={repo} selectedUrl={changeForm.sourceUrl} />
          <div className="flex flex-col gap-6 lg:sticky lg:top-24">
            {hasChange ? editor : <EmptyState title="Select a pull request or commit">It will appear here so you can review it and run the check.</EmptyState>}
            {resultPanel}
          </div>
        </div>
      ) : hasChange ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
          {editor}
          <div className="lg:sticky lg:top-24">
            {resultPanel ?? (
              <EmptyState title="Your result will show here">
                <span className="font-medium text-safe">Safe</span>, <span className="font-medium text-review">Needs review</span>, or{" "}
                <span className="font-medium text-risk">High risk</span>, with the rules it matched and a checklist before you ship.
              </EmptyState>
            )}
          </div>
        </div>
      ) : (
        resolved &&
        !resolveError && (
          <div className="mt-6">
            <EmptyState title="Start with a GitHub link">
              <p>Paste a repository to browse its pull requests and commits, or paste a pull request or commit directly.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => setChangeForm(EXAMPLE_CHANGE)}>
                  Use an example change
                </Button>
              </div>
            </EmptyState>
          </div>
        )
      )}
    </div>
  );
}

function ChangeEditor({
  form,
  setForm,
  onRun,
  running,
  disabled,
  activeRules,
  error,
  onDismissError,
  onClear,
}: {
  form: ChangeForm;
  setForm: (f: ChangeForm) => void;
  onRun: () => void;
  running: boolean;
  disabled: boolean;
  activeRules: number;
  error: string | null;
  onDismissError: () => void;
  onClear: () => void;
}) {
  const update = (patch: Partial<ChangeForm>) => setForm({ ...form, ...patch });
  const fileCount = form.context.filesChanged;

  function submit(event: FormEvent) {
    event.preventDefault();
    onRun();
  }

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-subtle">{SOURCE_LABEL[form.source]}</p>
            <h2 className="text-lg font-semibold">Change to check</h2>
          </div>
          <button type="button" onClick={onClear} className="text-sm text-muted hover:text-fg">
            Clear
          </button>
        </div>
        {form.sourceUrl && (
          <a href={form.sourceUrl} target="_blank" rel="noreferrer" className="truncate text-sm text-link hover:underline">
            {form.sourceUrl.replace(/^https:\/\/(github\.com\/)?/, "")} ↗
          </a>
        )}
        <Field label="Title">
          <Input value={form.title} onChange={(e) => update({ title: e.target.value })} required minLength={3} maxLength={300} placeholder="Add CDN caching to the cart API" />
        </Field>
        <Field label="What changes and why">
          <TextArea value={form.summary} onChange={(e) => update({ summary: e.target.value })} rows={4} maxLength={10000} placeholder="Describe the change, or paste the PR description" />
        </Field>
        <details className="group rounded-xl border border-border" open={!form.sourceUrl}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-medium">
            <span>
              Diff{" "}
              <span className="font-normal text-subtle">
                {form.diff ? `· ${typeof fileCount === "number" ? `${fileCount} files · ` : ""}${form.diff.length.toLocaleString()} chars` : "· optional"}
              </span>
            </span>
            <span className="text-subtle transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-border p-3">
            <TextArea
              value={form.diff}
              onChange={(e) => update({ diff: e.target.value })}
              rows={10}
              maxLength={80000}
              className="font-mono text-xs"
              placeholder="Paste a unified diff or the important parts"
              aria-label="Diff"
            />
            {form.truncationNote && <p className="mt-2 text-xs text-review">{form.truncationNote}</p>}
          </div>
        </details>

        {error && <ErrorNote message={error} onDismiss={onDismissError} />}

        <Button type="submit" variant="primary" size="lg" loading={running} disabled={disabled || form.title.trim().length < 3}>
          Check against {activeRules} rule{activeRules === 1 ? "" : "s"}
        </Button>
      </form>
    </Card>
  );
}

const SOURCE_LABEL: Record<ChangeForm["source"], string> = {
  manual: "Written by hand",
  github_url: "From GitHub",
  github_pr: "GitHub pull request",
  github_commit: "GitHub commit",
  netlify_deploy: "Netlify deploy",
  seed: "Sample",
};
