"use client";

import { useSyncExternalStore } from "react";

export type TokenKind = "github" | "netlify";

const TOKEN_KEYS: Record<TokenKind, string> = {
  github: "postrule.github-token",
  netlify: "postrule.netlify-token",
};

const TOKEN_EVENT = "postrule:tokens";

/**
 * Integration tokens live only in this tab's sessionStorage (cleared when the tab closes).
 * They are sent per request in a header and forwarded by PostRule's server to GitHub/Netlify —
 * never persisted in Netlify Database or logged.
 */
export function readToken(kind: TokenKind): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEYS[kind]);
  } catch {
    return null;
  }
}

export function writeToken(kind: TokenKind, value: string | null) {
  try {
    if (value) window.sessionStorage.setItem(TOKEN_KEYS[kind], value);
    else window.sessionStorage.removeItem(TOKEN_KEYS[kind]);
  } catch {
    // sessionStorage unavailable: the token simply won't survive a reload.
  }
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(TOKEN_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(TOKEN_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useToken(kind: TokenKind): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readToken(kind),
    () => null,
  );
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Attach the stored GitHub and/or Netlify token headers. */
  tokens?: TokenKind[];
  signal?: AbortSignal;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  for (const kind of options.tokens ?? []) {
    const token = readToken(kind);
    if (token) headers[kind === "github" ? "x-github-token" : "x-netlify-token"] = token;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Network error — check your connection and try again.", 0, "NETWORK");
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = (data ?? {}) as { error?: string; code?: string };
    throw new ApiError(body.error ?? `Request failed (${response.status}).`, response.status, body.code);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}
