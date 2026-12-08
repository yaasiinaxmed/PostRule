"use client";

import { PageHeader, VerdictBadge } from "@/components/ui";
import { MARKS, type MarkId } from "./marks";
import { selectMark, useSelectedMark } from "./BrandMark";

const PALETTE: { name: string; hex: string; role: string }[] = [
  { name: "Ink", hex: "#181A1C", role: "Text and mark" },
  { name: "Muted", hex: "#545A61", role: "Secondary text" },
  { name: "Paper", hex: "#FBFBFA", role: "Background" },
  { name: "Line", hex: "#E4E7E9", role: "Borders" },
  { name: "Accent", hex: "#32E6E2", role: "Primary buttons" },
  { name: "Link", hex: "#00807C", role: "Links and the check" },
];

const FILES: Record<MarkId, string> = {
  "shield-bracket": "/brand/postrule-mark-shield-bracket.svg",
  "ledger-rule": "/brand/postrule-mark-ledger-rule.svg",
  "p-monogram": "/brand/postrule-mark-p-monogram.svg",
};

export function BrandGallery() {
  const selected = useSelectedMark();

  return (
    <div>
      <PageHeader
        title="Brand"
        description="Three PostRule marks. Pick the one shown in the header; the choice is saved in this browser only."
      />

      <section className="grid gap-4 md:grid-cols-3">
        {(Object.keys(MARKS) as MarkId[]).map((id) => {
          const mark = MARKS[id];
          const active = id === selected;
          return (
            <article
              key={id}
              className={`flex flex-col rounded-2xl border bg-surface p-5 shadow-card ${active ? "border-link" : "border-border"}`}
            >
              <div className="mb-4 flex h-40 items-center justify-center rounded-xl bg-surface-2">
                <mark.Component size={96} />
              </div>
              <div className="mb-4 flex items-center justify-center gap-6 rounded-xl border border-border py-3">
                <mark.Component size={40} />
                <mark.Component size={24} />
                <mark.Component size={16} />
              </div>
              <p className="text-xs font-medium text-subtle">{mark.tagline}</p>
              <h2 className="mt-0.5 text-lg font-semibold">{mark.name}</h2>
              <p className="mt-1 flex-1 text-sm text-muted">{mark.description}</p>
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectMark(id)}
                  disabled={active}
                  className={`h-10 flex-1 rounded-full px-4 text-sm font-semibold transition-colors ${
                    active ? "cursor-default bg-accent-soft text-link" : "bg-accent text-accent-ink hover:bg-accent-hover"
                  }`}
                >
                  {active ? "In use" : "Use this mark"}
                </button>
                <a
                  href={FILES[id]}
                  download
                  className="flex h-10 items-center rounded-full border border-border-strong px-4 text-sm font-medium text-fg hover:bg-surface-2"
                >
                  SVG
                </a>
              </div>
            </article>
          );
        })}
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h2 className="mb-4 text-lg font-semibold">Colors</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PALETTE.map((c) => (
              <div key={c.hex} className="overflow-hidden rounded-xl border border-border">
                <div className="h-14" style={{ background: c.hex }} />
                <div className="px-3 py-2">
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="font-mono text-xs text-subtle">
                    {c.hex} · {c.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h2 className="mb-4 text-lg font-semibold">Results</h2>
          <div className="flex flex-col items-start gap-3">
            <VerdictBadge verdict="SAFE" />
            <VerdictBadge verdict="NEEDS_REVIEW" />
            <VerdictBadge verdict="HIGH_RISK" />
          </div>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Logo</h2>
          <div className="rounded-xl bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/postrule-logo.svg" alt="PostRule logo" width={200} height={56} />
          </div>
          <a href="/postrule-logo.svg" download className="mt-3 inline-block text-sm font-medium text-link hover:underline">
            Download logo SVG
          </a>
        </div>
      </section>
    </div>
  );
}
