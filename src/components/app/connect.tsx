"use client";

import { useState, type ReactNode } from "react";
import { Button } from "../ui";

/** The "not connected yet" view for GitHub and Netlify: one-click OAuth sign-in. */
export function ConnectPanel({
  service,
  icon,
  intro,
  permissions,
  available,
  onSignIn,
}: {
  service: "GitHub" | "Netlify";
  icon: ReactNode;
  intro: ReactNode;
  permissions: string[];
  /** This deployment has an OAuth app configured for the service. */
  available: boolean;
  onSignIn: () => void;
}) {
  const [redirecting, setRedirecting] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-muted">{intro}</p>

      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          size="lg"
          loading={redirecting}
          disabled={!available}
          onClick={() => {
            setRedirecting(true);
            onSignIn();
          }}
        >
          {icon}
          Continue with {service}
        </Button>
        <p className="text-center text-xs text-subtle">
          {available
            ? `You'll approve access on ${service}, then come right back here.`
            : `Sign in with ${service} isn't set up on this deployment yet.`}
        </p>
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

      <p className="rounded-xl bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
        Your {service} sign-in is kept in an encrypted cookie that page scripts can&apos;t read, for 12 hours. PostRule sends it only
        to {service} and never saves it to the database or logs it. Disconnect any time.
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
