import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { DatabaseNotConfiguredError } from "./db";
import type { ApiErrorBody } from "./types";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function json<T>(body: T, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init?.headers ?? {}) },
  });
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) {
    return json<ApiErrorBody>({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error instanceof DatabaseNotConfiguredError) {
    return json<ApiErrorBody>({ error: error.message, code: "DATABASE_NOT_CONFIGURED" }, { status: 503 });
  }
  if (error instanceof z.ZodError) {
    const first = error.issues[0];
    const where = first?.path.length ? `${first.path.join(".")}: ` : "";
    return json<ApiErrorBody>(
      { error: `Invalid request — ${where}${first?.message ?? "validation failed"}`, code: "INVALID_INPUT" },
      { status: 400 },
    );
  }
  // Never echo raw driver/provider errors (they can include connection details); log a summary server-side.
  const name = error instanceof Error ? error.name : "UnknownError";
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[postrule] ${name}: ${message.slice(0, 300)}`);
  return json<ApiErrorBody>({ error: "Something went wrong on the server. Please try again.", code: "INTERNAL" }, { status: 500 });
}

export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.", "INVALID_JSON");
  }
  return schema.parse(raw);
}

export const uuidSchema = z.string().uuid();

/**
 * Best-effort, per-instance sliding-window limiter for AI-backed routes. Netlify recommends
 * rate limiting functions that call the AI Gateway; this keeps a single visitor from burning
 * the team's credit budget. Instances are short-lived, so this is a guard, not a quota.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(request: Request, key: string, limit: number, windowMs: number) {
  const ip =
    request.headers.get("x-nf-client-connection-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";
  const bucketKey = `${key}:${ip}`;
  const now = Date.now();
  const hits = (buckets.get(bucketKey) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
    throw new HttpError(429, `Too many requests — try again in ${retryAfter}s.`, "RATE_LIMITED");
  }
  hits.push(now);
  buckets.set(bucketKey, hits);
  if (buckets.size > 5000) buckets.clear();
}
