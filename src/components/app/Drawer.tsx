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
      <button type="button" aria-label="Close panel" className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside className="pr-drawer relative flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl">
        <header className="flex h-16 items-center justify-between border-b border-border px-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="Close"
          >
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
    <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
      Your {service} token is kept in this browser tab only and cleared when you close it. PostRule passes it to the{" "}
      {service} API for each request. It is never saved to the database or logged.
    </p>
  );
}

export function ListButton({
  title,
  meta,
  onClick,
  active = false,
  trailing,
}: {
  title: ReactNode;
  meta?: ReactNode;
  onClick: () => void;
  active?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-2 ${active ? "bg-surface-2" : ""}`}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-fg">{title}</span>
        {meta && <span className="block truncate text-xs text-subtle">{meta}</span>}
      </span>
      {trailing}
    </button>
  );
}
