import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "must be an http(s) URL")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const bugInputSchema = z.object({
  title: text(200).min(3, "Title is required"),
  area: text(120).default(""),
  whatHappened: text(8000).min(10, "Describe what happened (at least 10 characters)"),
  rootCause: text(8000).default(""),
  impact: text(2000).default(""),
  source: z.enum(["manual", "github_issue"]).default("manual"),
  sourceUrl: optionalUrl,
});

export const MAX_DIFF_CHARS = 80_000;

export const changeInputSchema = z
  .object({
    title: text(300).min(3, "Title is required"),
    summary: text(10_000).default(""),
    diff: text(MAX_DIFF_CHARS).default(""),
    source: z.enum(["manual", "github_url", "github_pr", "github_commit", "netlify_deploy"]).default("manual"),
    sourceUrl: optionalUrl,
    context: z
      .record(z.string().max(60), z.union([z.string().max(500), z.number(), z.boolean(), z.null()]))
      .default({})
      .refine((v) => Object.keys(v).length <= 30, "too many context fields"),
  })
  .refine((v) => v.summary.length + v.diff.length >= 10, {
    message: "Provide a change summary or diff (at least 10 characters)",
    path: ["summary"],
  });
