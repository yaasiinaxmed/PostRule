"use client";

import { useMemo, useState } from "react";
import type { RuleRecord, Severity } from "@/lib/types";
import { Button, EmptyState, Input } from "../ui";
import { RuleCard } from "./RuleCard";

const FILTERS: ("ALL" | Severity)[] = ["ALL", "HIGH", "MEDIUM", "LOW"];

export function RulebookPanel({
  rules,
  loading,
  onToggle,
  onDelete,
  onSeed,
  seeding,
  onCreate,
}: {
  rules: RuleRecord[];
  loading: boolean;
  onToggle: (id: string, active: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSeed: () => void;
  seeding: boolean;
  onCreate: () => void;
}) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<"ALL" | Severity>("ALL");
  const [showInactive, setShowInactive] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      if (severity !== "ALL" && r.severity !== severity) return false;
      if (!showInactive && !r.active) return false;
      if (!q) return true;
      return [r.title, r.statement, r.area, r.invariant, ...r.tags, r.bugTitle ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [rules, query, severity, showInactive]);

  if (!loading && rules.length === 0) {
    return (
      <EmptyState title="The rulebook is empty">
        <p>Turn a past bug into your first rule, or load six realistic sample rules in one click.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button variant="primary" onClick={onSeed} loading={seeding}>
            Seed sample data
          </Button>
          <Button onClick={onCreate}>Create a rule</Button>
        </div>
      </EmptyState>
    );
  }

  const active = rules.filter((r) => r.active).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Rulebook</h2>
          <p className="text-sm text-ink-300">
            {active} active of {rules.length} stored in Netlify Database. Inactive rules are skipped during change checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search rules, tags, areas…" className="sm:w-60" aria-label="Search rules" />
          <div className="flex rounded-md border border-line bg-ink-900 p-0.5" role="group" aria-label="Filter by severity">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSeverity(f)}
                className={`rounded px-2 py-1 font-mono text-[11px] font-semibold ${
                  severity === f ? "bg-ink-700 text-ink-50" : "text-ink-400 hover:text-ink-50"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs text-ink-300">
            <input type="checkbox" className="accent-teal-400" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            Show inactive
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No rules match these filters" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((rule) => (
            <RuleCard
              key={rule.id}
              rule={rule}
              onToggle={(v) => onToggle(rule.id, v)}
              onDelete={() => onDelete(rule.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
