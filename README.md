<p align="center">
  <img src="public/postrule-logo.svg" alt="PostRule" width="232" height="64" />
</p>

<p align="center"><strong>Every incident becomes a rule. Every change gets checked against it.</strong></p>

PostRule is an engineering work tool that turns past bugs, incidents, and postmortems into **auditable, testable rules**, then checks proposed changes (pull requests, commits, Netlify deploys, or a pasted diff) against those rules **before you ship**.

Built for **Netlify Unwrapped — Track 2 (Work tools)** on **Netlify Database** and **Netlify AI Gateway**.

## What it does

| Flow | How it works |
| --- | --- |
| **Bug → Rule** | Describe an incident (or import a GitHub issue). Netlify AI Gateway synthesizes a rule: statement, assertable invariant, severity (`LOW`/`MEDIUM`/`HIGH`), verification check, and match tags. The bug and the rule are saved together in Netlify Database. |
| **Check a change** | Paste a summary/diff, paste a public GitHub PR or commit URL, or pick a PR, commit, or Netlify deploy from the connected drawers. PostRule loads active rules from Netlify Database, evaluates the change through Netlify AI Gateway, and returns `SAFE`, `NEEDS_REVIEW`, or `HIGH_RISK` with matched rules, findings, and a pre-ship checklist. Every verdict is written to `change_evaluations`. |
| **Rulebook** | Search and filter stored rules, toggle them active/inactive, or delete them. |
| **Audit history** | Every past evaluation with its verdict, risk score, matched rules, and the model that produced it. |
| **Seed sample data** | One click loads six realistic rules and two audit entries, with no login or tokens needed. |

GitHub and Netlify connections are **optional**. Everything works without signing in, and public GitHub URLs work without a token.

## Architecture

```
src/
  app/
    page.tsx                     Workbench (client UI)
    brand/page.tsx               Logo concepts, palette, badges
    icon.svg                     Favicon (Shield + Rule Bracket mark)
    api/
      status/                    GET  DB + AI Gateway status and counts
      seed/                      POST idempotent sample data
      rules/                     GET  rulebook
      rules/synthesize/          POST bug → rule (AI Gateway + DB)
      rules/[id]/                PATCH active toggle · DELETE
      evaluate/                  POST change → verdict (DB rules + AI Gateway → change_evaluations)
      evaluations/               GET  audit history
      github/{me,repos,issues,pulls,commits}   GET  optional GitHub browsing
      github/context/            POST resolve PR / commit / issue (URL or repo+ref)
      netlify/{me,sites,deploys} GET  optional Netlify browsing
      netlify/context/           POST resolve a deploy (+ its GitHub commit diff)
  lib/
    db.ts            Netlify Database pool (@netlify/database), idempotent schema bootstrap
    schema.ts        DDL (mirrored in netlify/database/migrations/0001_postrule_init)
    repo.ts          Data access for bugs, rules, change_evaluations
    ai.ts            Netlify AI Gateway calls (structured outputs) + grounding guardrails
    ai-config.ts     Gateway detection and status
    heuristics.ts    Offline engine, local development only
    github.ts        GitHub REST client, URL parsing, diff assembly
    netlify.ts       Netlify API client, deploy → change context
  components/
    brand/           3 SVG logo marks + selector
    workbench/       Panels, drawers, rule/evaluation views
```

### Netlify Database

Tables are created by the migration at `netlify/database/migrations/0001_postrule_init/migration.sql`, which Netlify applies before publishing production deploys. They are also created idempotently on first use (`CREATE … IF NOT EXISTS` under an advisory lock), so local and branch databases work immediately.

- `bugs`: incident title, area, what happened, root cause, impact, source (`manual` / `github_issue` / `seed`), source URL
- `rules`: statement, invariant, severity, verification check, area, tags, rationale, `active`, `generated_by`, model, FK → `bugs`
- `change_evaluations`: change title/summary, source, context (jsonb), verdict, risk score, matched rules, findings, checklist (jsonb), rules considered, model

Connection string resolution: `NETLIFY_DB_URL` → `DATABASE_URL` → `NETLIFY_DATABASE_URL`. `/api/status` reports clearly when none is set.

### Netlify AI Gateway

`src/lib/ai.ts` calls Claude (`claude-opus-5-5` by default) through the gateway's Anthropic endpoint using the injected `ANTHROPIC_API_KEY` / `ANTHROPIC_BASE_URL`. `AI_GATEWAY_API_KEY` / `AI_GATEWAY_BASE_URL` override them when set. Both calls use **structured outputs** (JSON schema), so responses are always well-formed. Evaluation results are then grounded in the stored rulebook:

- Unknown rule IDs are dropped.
- A direct match on a `HIGH`-severity rule can never be `SAFE`.
- `HIGH_RISK` must cite at least one stored rule.

Untrusted PR, commit, or deploy text is fenced in the prompt and treated as data. AI routes have a per-IP rate limit.

If no gateway credentials exist **in local development**, an offline keyword heuristic keeps the app usable and is clearly labeled. In production the API returns a clear `503` instead of silently degrading.

### Token handling (GitHub / Netlify)

Tokens are kept in the browser tab's `sessionStorage` and sent per request in `x-github-token` / `x-netlify-token` headers. The server forwards them only to `api.github.com` / `api.netlify.com`. They are never written to the database and never logged.

## Environment variables

| Variable | Where it comes from | Purpose |
| --- | --- | --- |
| `NETLIFY_DB_URL` | Injected by Netlify Database (deploys, `netlify dev`) | Postgres connection |
| `DATABASE_URL` | You (optional, local) | Any Postgres for plain `next dev` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` | Injected by Netlify AI Gateway | Gateway credentials |
| `AI_GATEWAY_API_KEY`, `AI_GATEWAY_BASE_URL` | You (optional) | Explicit gateway credentials (take precedence) |
| `POSTRULE_AI_MODEL` | Optional | Defaults to `claude-opus-5-5` |
| `POSTRULE_AI_EFFORT` | Optional | `low` / `medium` (default) / `high` |
| `POSTRULE_ALLOW_OFFLINE_AI` | Optional | `true` allows the heuristic engine in production |

## Local development

```bash
npm install
cp .env.example .env.local        # set DATABASE_URL, or use netlify dev below
npm run dev                       # http://localhost:3000

# With Netlify primitives locally (local Netlify Database + AI Gateway for a linked site)
netlify login
netlify link                      # or: netlify init
netlify dev
netlify database migrations apply # local DB doesn't auto-apply migrations

npm run typecheck                 # next typegen && tsc --noEmit
npm run lint
npm run build
```

## Deploy

```bash
netlify login
netlify init                      # create + link the site (or `netlify link` for an existing one)
netlify deploy --build --prod     # first production deploy provisions Netlify Database and activates AI Gateway
netlify deploy --build --prod     # redeploy so functions pick up the gateway variables, then check /api/status
```

AI Gateway requires a credit-based Netlify plan (Free, Personal, or Pro) and activates after the first production deploy.

## License

MIT
