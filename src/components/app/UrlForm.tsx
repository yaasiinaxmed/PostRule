"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GitHubMark } from "@/components/logos";
import { Button } from "../ui";

/**
 * The primary entry point: paste a public GitHub repo, pull request, or commit URL.
 * Navigates to /check?url=…, which resolves it.
 */
export function UrlForm({ initial = "", size = "md", autoFocus = false }: { initial?: string; size?: "md" | "lg"; autoFocus?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const large = size === "lg";

  function submit(event: FormEvent) {
    event.preventDefault();
    const url = value.trim();
    if (!url) return;
    router.push(`/check?url=${encodeURIComponent(url)}`);
  }

  return (
    <form
      onSubmit={submit}
      className={`flex w-full items-center gap-2 rounded-full border border-border-strong bg-surface shadow-card transition-colors focus-within:border-link focus-within:ring-2 focus-within:ring-accent/30 ${
        large ? "p-1.5 pl-5" : "p-1 pl-4"
      }`}
    >
      <GitHubMark size={large ? 20 : 16} className="shrink-0 text-subtle" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus={autoFocus}
        spellCheck={false}
        aria-label="GitHub repository, pull request, or commit URL"
        placeholder="https://github.com/owner/repo"
        className={`min-w-0 flex-1 bg-transparent text-fg placeholder:text-subtle focus:outline-none ${large ? "h-11 text-base" : "h-9 text-sm"}`}
      />
      <Button type="submit" variant="primary" size={large ? "lg" : "md"} disabled={!value.trim()}>
        Check
      </Button>
    </form>
  );
}
