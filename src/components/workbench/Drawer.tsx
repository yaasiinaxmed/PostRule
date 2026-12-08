"use client";

import { useEffect, type ReactNode } from "react";

export function Drawer({
  open,
  onClose,
  title,
  icon,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close panel" className="absolute inset-0 bg-ink-950/70 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="pr-drawer relative flex h-full w-full max-w-xl flex-col border-l border-line bg-ink-900 shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {icon}
            {title}
          </h2>
          <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-xl leading-none text-ink-400 hover:bg-ink-800 hover:text-ink-50" aria-label="Close">
            ×
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
      </aside>
    </div>
  );
}

export function TokenNotice({ service }: { service: "GitHub" | "Netlify" }) {
  return (
    <p className="rounded-md border border-line bg-ink-850 px-3 py-2 text-xs leading-relaxed text-ink-400">
      🔒 Your {service} token stays in this browser tab&apos;s session storage (cleared when the tab closes). PostRule&apos;s
      server forwards it to the {service} API for each request — it is never written to Netlify Database and never logged.
    </p>
  );
}
