"use client";

import Link from "next/link";
import { MARKS, type MarkId } from "./marks";
import { selectMark, useSelectedMark, Wordmark } from "./BrandMark";

const PALETTE: { name: string; hex: string; role: string }[] = [
  { name: "Ink 900", hex: "#0B1920", role: "App background" },
  { name: "Ink 850", hex: "#0E1E25", role: "Panels" },
  { name: "Ink 800", hex: "#142832", role: "Raised surfaces" },
  { name: "Line", hex: "#1E3A47", role: "Borders" },
  { name: "Ink 50", hex: "#F0F7F9", role: "Primary text" },
  { name: "Ink 300", hex: "#9BB4BE", role: "Secondary text" },
  { name: "Teal 400", hex: "#00C7B7", role: "Primary accent" },
  { name: "Teal 500", hex: "#00AD9F", role: "Accent hover" },
  { name: "Teal 300", hex: "#2CE8D7", role: "Highlight" },
];

const STATUS = [
  { label: "SAFE", cls: "bg-safe-bg text-safe border-safe/40" },
  { label: "NEEDS_REVIEW", cls: "bg-review-bg text-review border-review/40" },
  { label: "HIGH_RISK", cls: "bg-risk-bg text-risk border-risk/40" },
];

const FILES: Record<MarkId, string> = {
  "shield-bracket": "/brand/postrule-mark-shield-bracket.svg",
  "ledger-rule": "/brand/postrule-mark-ledger-rule.svg",
  "p-monogram": "/brand/postrule-mark-p-monogram.svg",
};

export function BrandGallery() {
  const selected = useSelectedMark();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="rounded-md">
          <Wordmark />
        </Link>
        <Link
          href="/"
          className="rounded-md border border-line px-3 py-1.5 text-sm text-ink-300 transition hover:border-teal-400 hover:text-ink-50"
        >
          ← Back to workbench
        </Link>
      </header>

      <section className="mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-400">Brand system</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Three PostRule logo marks</h1>
        <p className="mt-2 max-w-2xl text-ink-300">
          Pick the mark used in the app header. Your choice is saved in this browser only. The favicon and
          downloadable lockup use the primary Shield + Rule Bracket mark.
        </p>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {(Object.keys(MARKS) as MarkId[]).map((id) => {
          const mark = MARKS[id];
          const active = id === selected;
          return (
            <article
              key={id}
              className={`flex flex-col rounded-xl border bg-ink-850 p-5 transition ${
                active ? "border-teal-400 shadow-[0_0_0_1px_rgba(0,199,183,0.4)]" : "border-line"
              }`}
            >
              <div className="grid-backdrop mb-5 flex h-44 items-center justify-center rounded-lg border border-line bg-ink-900">
                <mark.Component size={112} />
              </div>
              <div className="mb-4 flex items-center justify-center gap-6 rounded-lg border border-line bg-[#F0F7F9] py-4">
                <mark.Component size={40} />
                <mark.Component size={24} />
                <mark.Component size={16} />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-400">{mark.tagline}</p>
              <h2 className="mt-1 text-lg font-semibold">{mark.name}</h2>
              <p className="mt-1 flex-1 text-sm text-ink-300">{mark.description}</p>
              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectMark(id)}
                  disabled={active}
                  className={`flex-1 rounded-md px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? "cursor-default bg-teal-950 text-teal-300"
                      : "bg-teal-400 text-ink-950 hover:bg-teal-500"
                  }`}
                >
                  {active ? "In use" : "Use this mark"}
                </button>
                <a
                  href={FILES[id]}
                  download
                  className="rounded-md border border-line px-3 py-2 text-sm text-ink-300 transition hover:border-teal-400 hover:text-ink-50"
                >
                  SVG
                </a>
              </div>
            </article>
          );
        })}
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-xl border border-line bg-ink-850 p-5">
          <h2 className="mb-4 text-lg font-semibold">Palette</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PALETTE.map((c) => (
              <div key={c.hex} className="overflow-hidden rounded-lg border border-line">
                <div className="h-14" style={{ background: c.hex }} />
                <div className="bg-ink-900 px-3 py-2">
                  <p className="text-sm font-medium">{c.name}</p>
                  <p className="font-mono text-xs text-ink-400">
                    {c.hex} · {c.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-ink-850 p-5">
          <h2 className="mb-4 text-lg font-semibold">Verdict badges</h2>
          <div className="flex flex-col gap-3">
            {STATUS.map((s) => (
              <span
                key={s.label}
                className={`w-fit rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tracking-wide ${s.cls}`}
              >
                {s.label}
              </span>
            ))}
          </div>
          <h2 className="mb-3 mt-8 text-lg font-semibold">Lockup</h2>
          <div className="rounded-lg border border-line bg-ink-900 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/postrule-logo.svg" alt="PostRule logo lockup" width={232} height={64} />
          </div>
          <a href="/postrule-logo.svg" download className="mt-3 inline-block text-sm text-teal-400 hover:text-teal-300">
            Download lockup SVG
          </a>
        </div>
      </section>
    </main>
  );
}
