import "server-only";
import { DatabaseNotConfiguredError, resolveDatabaseEnv } from "./db";
import * as blobs from "./repo-blobs";
import * as postgres from "./repo-postgres";

/**
 * Storage selection:
 *   1. Postgres (Netlify Database's NETLIFY_DB_URL, or DATABASE_URL) when a connection string exists.
 *   2. Netlify Blobs on Netlify (every plan, zero setup).
 */
export type StorageBackend = "postgres" | "blobs";

export function storageBackend(): StorageBackend | null {
  if (resolveDatabaseEnv()) return "postgres";
  if (blobs.blobsAvailable()) return "blobs";
  return null;
}

function backend(): typeof postgres {
  const kind = storageBackend();
  if (kind === "postgres") return postgres;
  if (kind === "blobs") return blobs;
  throw new DatabaseNotConfiguredError();
}

export const listRules: typeof postgres.listRules = (...args) => backend().listRules(...args);
export const getRule: typeof postgres.getRule = (...args) => backend().getRule(...args);
export const setRuleActive: typeof postgres.setRuleActive = (...args) => backend().setRuleActive(...args);
export const deleteRule: typeof postgres.deleteRule = (...args) => backend().deleteRule(...args);
export const createBugWithRule: typeof postgres.createBugWithRule = (...args) => backend().createBugWithRule(...args);
export const createEvaluation: typeof postgres.createEvaluation = (...args) => backend().createEvaluation(...args);
export const listEvaluations: typeof postgres.listEvaluations = (...args) => backend().listEvaluations(...args);
export const deleteEvaluation: typeof postgres.deleteEvaluation = (...args) => backend().deleteEvaluation(...args);
export const getCounts: typeof postgres.getCounts = (...args) => backend().getCounts(...args);
export const seedBugExists: typeof postgres.seedBugExists = (...args) => backend().seedBugExists(...args);
export const seedEvaluationExists: typeof postgres.seedEvaluationExists = (...args) => backend().seedEvaluationExists(...args);
