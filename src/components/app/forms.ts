import type { BugDraft, ChangeDraft } from "@/lib/integration-types";
import type { ChangeSource } from "@/lib/types";

export interface BugForm {
  title: string;
  area: string;
  whatHappened: string;
  rootCause: string;
  impact: string;
  source: "manual" | "github_issue";
  sourceUrl: string | null;
}

export const EMPTY_BUG: BugForm = {
  title: "",
  area: "",
  whatHappened: "",
  rootCause: "",
  impact: "",
  source: "manual",
  sourceUrl: null,
};

export const EXAMPLE_BUG: BugForm = {
  title: "Search index rebuild wiped synonyms in production",
  area: "search / indexing job",
  whatHappened:
    "A nightly reindex job was changed to recreate the index from scratch instead of updating it. The new index was created without the synonyms config, so searches like “tee” stopped matching “t-shirt” for 2 days.",
  rootCause:
    "Index settings were defined in two places; the rebuild path used the stale copy and no test compared live index settings with the source of truth.",
  impact: "Search conversion dropped 18% for 2 days before a customer reported it.",
  source: "manual",
  sourceUrl: null,
};

export function bugFromDraft(draft: BugDraft): BugForm {
  return { ...draft, source: "github_issue" };
}

export interface ChangeForm {
  title: string;
  summary: string;
  diff: string;
  source: ChangeSource;
  sourceUrl: string | null;
  context: Record<string, string | number | boolean | null>;
  truncationNote: string | null;
}

export const EMPTY_CHANGE: ChangeForm = {
  title: "",
  summary: "",
  diff: "",
  source: "manual",
  sourceUrl: null,
  context: {},
  truncationNote: null,
};

export const EXAMPLE_CHANGE: ChangeForm = {
  title: "Speed up order history with a new index and column",
  summary:
    "Adds a `fulfilled_at` column with a default to the orders table and an index on (customer_id, fulfilled_at) so the order history page loads faster. Ships in the same release as the code that reads the new column.",
  diff: `--- migrations/20261208_orders_fulfilled_at.sql (added, +3 −0)
+ALTER TABLE orders ADD COLUMN fulfilled_at timestamptz NOT NULL DEFAULT now();
+CREATE INDEX orders_customer_fulfilled_idx ON orders (customer_id, fulfilled_at);
--- src/orders/history.ts (modified, +4 −1)
-  ORDER BY created_at DESC
+  ORDER BY fulfilled_at DESC`,
  source: "manual",
  sourceUrl: null,
  context: {},
  truncationNote: null,
};

export function changeFromDraft(draft: ChangeDraft): ChangeForm {
  return { ...draft };
}
