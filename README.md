<p align="center">
  <img src="public/postrule-logo.svg" alt="PostRule" width="232" height="64" />
</p>

<p align="center"><strong>Every incident becomes a rule. Every change gets checked against it.</strong></p>

PostRule is an engineering work tool that turns past bugs, incidents, and postmortems into **auditable, testable rules**, then checks proposed changes (pull requests, commits, Netlify deploys, or a pasted diff) against those rules **before you ship**.

Built for **Netlify Unwrapped — Track 2 (Work tools)** on **Netlify Database** and **Netlify AI Gateway**.

## What it does

**Start with a link.** Paste a public GitHub repository, pull request, or commit URL on the home page. No sign-in is needed.

- **Repository:** browse its recent pull requests, commits, and issues, then pick one.
- **Pull request or commit:** PostRule loads the title, description, and diff. Run the check.
- **Issue:** it becomes the starting point for a new rule.

**Private repo?** Connect GitHub with a fine-grained token. **Checking deploys?** Connect Netlify to pick a production, preview, or failed deploy. PostRule reads the deploy's commit diff when it came from GitHub.

| Page | What it does |
| --- | --- |
| **Home** (`/`) | URL box, connect GitHub / Netlify, totals, and how it works. |
| **Check a change** (`/check`) | Resolves the pasted URL, shows the repo browser and the change, and runs the check. Active rules come from Netlify Database and the change is evaluated through Netlify AI Gateway. The result is **Safe**, **Needs review**, or **High risk**, with matched rules, findings, and a checklist to tick off before shipping. Every result is saved to `change_evaluations`. |
| **Rules** (`/rules`) | Search and filter rules by severity, turn them on or off, or delete them. You can also load sample data in one click. |
| **Add an incident** (`/rules/new`) | Describe what broke, or import a GitHub issue. Netlify AI Gateway writes a rule: statement, invariant ("must always be true"), severity, how to verify, and match tags. The incident and the rule are saved together in Netlify Database. |
| **History** (`/history`) | Every past check with its result, risk score, matched rules, and the model that produced it. |

GitHub and Netlify connections are **optional**. The official Netlify logo appears only on the Netlify integration and the "Built on Netlify" credit. PostRule keeps its own mark.

## Architecture

```
src/
  app/
    (app)/                       Pages sharing one header, footer, and connect drawers
      page.tsx                   Home: paste a GitHub URL
      check/page.tsx             Repo browser, change editor, result
      rules/page.tsx             Rule list
      rules/new/page.tsx         Incident → rule
      history/page.tsx           Past checks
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
      github/context/            POST resolve repo / PR / commit / issue (URL or repo+ref)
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
    app/             App shell, pages, repo browser, drawers, rule/result views
    brand/           PostRule shield mark and wordmark
    logos.tsx        Official Netlify and GitHub marks (integration and credit only)
    ui.tsx           Buttons, inputs, cards, badges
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

### Connect GitHub / Netlify

Users click **Continue with GitHub** or **Continue with Netlify**, approve access on the provider's page, and return to the page they were on. This is the standard OAuth authorization-code flow (`/api/auth/[provider]/start` → provider → `/api/auth/[provider]/callback`), with a one-time `state` check.

- The access token is sealed with AES-256-GCM into an **HTTP-only, SameSite=Lax cookie** that lasts 12 hours. Browser JavaScript can't read it.
- The server forwards it only to `api.github.com` / `api.netlify.com`. It is **never written to the database and never logged**.
- **Disconnect** clears the cookie.
- If this deployment has no OAuth app configured, or someone prefers it, the drawers also accept a personal access token. That token stays in the tab's `sessionStorage` and is sent per request in an `x-github-token` / `x-netlify-token` header.

**Set up the OAuth apps (once per deployment):**

1. **GitHub:** go to [github.com/settings/developers](https://github.com/settings/developers), then *New OAuth App*.
   - Homepage: `https://postrule.netlify.app`
   - Callback URL: `https://postrule.netlify.app/api/auth/github/callback`

   OAuth Apps need the `repo` scope to read private repositories. For read-only access, create a **GitHub App** instead, with Contents, Issues, Pull requests and Metadata all set to read-only and the same callback URL, and use its client ID and secret. GitHub then ignores the scope.
2. **Netlify:** go to [app.netlify.com/user/applications](https://app.netlify.com/user/applications), then *OAuth applications* → *New OAuth app*.
   - Redirect URI: `https://postrule.netlify.app/api/auth/netlify/callback`
3. Save the credentials on the site:
   ```bash
   netlify env:set POSTRULE_GITHUB_CLIENT_ID <id>
   netlify env:set POSTRULE_GITHUB_CLIENT_SECRET <secret> --secret
   netlify env:set POSTRULE_NETLIFY_CLIENT_ID <id>
   netlify env:set POSTRULE_NETLIFY_CLIENT_SECRET <secret> --secret
   ```
   Redeploy afterwards.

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
| `POSTRULE_GITHUB_CLIENT_ID`, `POSTRULE_GITHUB_CLIENT_SECRET` | Your GitHub OAuth App / GitHub App | Enables **Continue with GitHub** |
| `POSTRULE_NETLIFY_CLIENT_ID`, `POSTRULE_NETLIFY_CLIENT_SECRET` | Your Netlify OAuth app | Enables **Continue with Netlify** |
| `POSTRULE_GITHUB_SCOPE` | Optional | Defaults to `repo read:user` |
| `POSTRULE_SESSION_SECRET` | Optional | Key for the sign-in cookie (defaults to the client secret) |
| `POSTRULE_PUBLIC_URL` | Optional | Forces the OAuth callback origin |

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

Netlify Database and AI Gateway both require a **credit-based** Netlify plan (Free, Personal, or Pro). On a legacy plan the build stops at *Netlify Database setup* with `database feature not available for this account`. To fix this, switch the team to a credit-based plan under *Team settings → Billing*, then deploy again. AI Gateway activates after the first production deploy.

## License

MIT
