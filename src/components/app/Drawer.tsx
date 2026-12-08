"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, Field, Input } from "../ui";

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

/**
 * The "not connected yet" view for GitHub and Netlify. Offers one-click sign-in when this
 * deployment has an OAuth app, and keeps a personal access token as a fallback.
 */
export function ConnectPanel({
  service,
  icon,
  intro,
  permissions,
  oauth,
  onSignIn,
  tokenSteps,
  tokenPlaceholder,
  onConnectToken,
  connecting,
}: {
  service: "GitHub" | "Netlify";
  icon: ReactNode;
  intro: ReactNode;
  permissions: string[];
  oauth: boolean;
  onSignIn: () => void;
  tokenSteps: ReactNode;
  tokenPlaceholder: string;
  onConnectToken: (token: string) => Promise<boolean>;
  connecting: boolean;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const [tokenInput, setTokenInput] = useState("");

  async function submitToken(event: FormEvent) {
    event.preventDefault();
    const value = tokenInput.trim();
    if (value && (await onConnectToken(value))) setTokenInput("");
  }

  const tokenForm = (
    <form onSubmit={submitToken} className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5 text-sm text-muted">{tokenSteps}</ol>
      <Field label="Personal access token">
        <Input
          type="password"
          autoComplete="off"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder={tokenPlaceholder}
        />
      </Field>
      <Button type="submit" variant={oauth ? "secondary" : "primary"} loading={connecting} disabled={!tokenInput.trim()}>
        Connect with token
      </Button>
    </form>
  );

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-muted">{intro}</p>

      {oauth ? (
        <>
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              size="lg"
              loading={redirecting}
              onClick={() => {
                setRedirecting(true);
                onSignIn();
              }}
            >
              {icon}
              Continue with {service}
            </Button>
            <p className="text-center text-xs text-subtle">You&apos;ll approve access on {service}, then come right back here.</p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">PostRule will</p>
            <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted">
              {permissions.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-safe" aria-hidden>
                    ✓
                  </span>
                  {p}
                </li>
              ))}
              <li className="flex gap-2">
                <span className="text-subtle" aria-hidden>
                  ✕
                </span>
                Never change your code, settings, or deploys
              </li>
            </ul>
          </div>
          <details className="group rounded-xl border border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-muted hover:text-fg">
              Use a personal access token instead
              <span className="transition-transform group-open:rotate-180" aria-hidden>
                ⌄
              </span>
            </summary>
            <div className="border-t border-border p-4">{tokenForm}</div>
          </details>
        </>
      ) : (
        tokenForm
      )}

      <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
        {oauth
          ? `Your ${service} sign-in is kept in an encrypted, browser-only cookie for 12 hours. A pasted token stays in this tab only. `
          : `Your token stays in this browser tab only and is cleared when you close it. `}
        PostRule sends it only to {service} and never saves it to the database or logs it.
      </p>
    </div>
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
