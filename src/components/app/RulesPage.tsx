"use client";

import { useMemo, useState } from "react";
import type { Severity } from "@/lib/types";
import { Button, ButtonLink, EmptyState, Input, PageHeader, Spinner } from "../ui";
import { useApp } from "./AppShell";
import { RuleCard } from "./RuleCard";

const SEVERITIES: ("ALL" | Severity)[] = ["ALL", "HIGH", "MEDIUM", "LOW"];
const SEVERITY_LABEL: Record<"ALL" | Severity, string> = { ALL: "All", HIGH: "High", MEDIUM: "Medium", LOW: "Low" };

export function RulesPage() {
  const { rules, loading, dbReady, seed, seeding, toggleRule, deleteRule, activeRules } = useApp();
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<"ALL" | Severity>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      if (severity !== "ALL" && r.severity !== severity) return false;
      if (!q) return true;
      return [r.title, r.statement, r.invariant, r.area ?? "", ...r.tags].some((s) => s.toLowerCase().includes(q));
    });
  }, [rules, query, severity]);

  return (
    <div>
      <PageHeader
        title="Rules"
        description={
          rules.length > 0
            ? `${activeRules} of ${rules.length} rules are on. Changes are checked against the rules that are on.`
            : "Each rule comes from something that broke before. Changes are checked against them."
        }
        actions={
          <>
            {dbReady && (
              <Button variant="ghost" loading={seeding} onClick={() => void seed()}>
                Load sample data
              </Button>
            )}
            <ButtonLink href="/rules/new" variant="primary">
              Add an incident
            </ButtonLink>
          </>
        }
      />

      {loading ? (
        <p className="flex items-center gap-2 py-10 text-sm text-muted">
          <Spinner /> Loading rules…
        </p>
      ) : rules.length === 0 ? (
        <EmptyState title="No rules yet">
          <p>Write down an incident or import a GitHub issue, and PostRule will turn it into a rule you can check changes against.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/rules/new" variant="primary">
              Add an incident
            </ButtonLink>
            {dbReady && (
              <Button loading={seeding} onClick={() => void seed()}>
                Load sample data
              </Button>
            )}
          </div>
        </EmptyState>
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="sm:max-w-sm sm:flex-1">
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search rules" aria-label="Search rules" type="search" />
            </div>
            <div className="flex gap-1" role="group" aria-label="Filter by severity">
              {SEVERITIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={severity === s}
                  onClick={() => setSeverity(s)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    severity === s ? "bg-fg text-bg" : "text-muted hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  {SEVERITY_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="No rules match">Try a different search or severity.</EmptyState>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filtered.map((rule) => (
                <RuleCard key={rule.id} rule={rule} onToggle={(v) => toggleRule(rule.id, v)} onDelete={() => deleteRule(rule.id)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
