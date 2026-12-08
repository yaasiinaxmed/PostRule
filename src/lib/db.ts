import "server-only";
import { Pool } from "pg";
import { SCHEMA_STATEMENTS } from "./schema";

/**
 * Postgres access (Netlify Database, or any Postgres you point it at).
 *
 * Connection string resolution order:
 *   1. NETLIFY_DB_URL        – injected by Netlify Database (production, deploy previews, `netlify dev`)
 *   2. DATABASE_URL          – any Postgres URL you supply yourself (e.g. a Neon branch locally)
 *   3. NETLIFY_DATABASE_URL  – legacy Netlify DB (Neon extension) variable
 */
const ENV_VARS = ["NETLIFY_DB_URL", "DATABASE_URL", "NETLIFY_DATABASE_URL"] as const;

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Storage is not configured. Deploy to Netlify (Netlify Blobs or Netlify Database), run `netlify dev`, or set DATABASE_URL.",
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export interface QueryResultLike<T> {
  rows: T[];
  rowCount?: number | null;
}

interface Queryable {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResultLike<T>>;
}

interface PoolClientLike extends Queryable {
  release(): void;
}

interface PoolLike extends Queryable {
  connect(): Promise<PoolClientLike>;
}

interface DbState {
  pool: PoolLike;
  connectionString: string;
  schemaReady: Promise<void> | null;
}

const globalForDb = globalThis as unknown as { __postruleDb?: DbState };

export function resolveDatabaseEnv(): { envVar: (typeof ENV_VARS)[number]; url: string } | null {
  for (const envVar of ENV_VARS) {
    const url = process.env[envVar];
    if (url && url.trim()) return { envVar, url: url.trim() };
  }
  return null;
}

function getState(): DbState {
  const resolved = resolveDatabaseEnv();
  if (!resolved) throw new DatabaseNotConfiguredError();

  const existing = globalForDb.__postruleDb;
  if (existing && existing.connectionString === resolved.url) return existing;

  const pool = new Pool({ connectionString: resolved.url, max: 5, idleTimeoutMillis: 10_000 });
  const state: DbState = {
    pool: pool as unknown as PoolLike,
    connectionString: resolved.url,
    schemaReady: null,
  };
  globalForDb.__postruleDb = state;
  return state;
}

async function applySchema(pool: PoolLike): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize concurrent cold starts so CREATE ... IF NOT EXISTS never races.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('postrule_schema'))");
    for (const statement of SCHEMA_STATEMENTS) {
      await client.query(statement);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Ensures tables exist (once per warm instance), then returns the pool. */
export async function db(): Promise<Queryable> {
  const state = getState();
  if (!state.schemaReady) {
    state.schemaReady = applySchema(state.pool).catch((error: unknown) => {
      state.schemaReady = null;
      throw error;
    });
  }
  await state.schemaReady;
  return state.pool;
}

export async function withTransaction<T>(fn: (client: Queryable) => Promise<T>): Promise<T> {
  await db();
  const client = await getState().pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
