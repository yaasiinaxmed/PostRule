<p align="center">
  <a href="https://postrule.netlify.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="public/postrule-logo-dark.svg" />
      <img src="public/postrule-logo.svg" alt="PostRule" width="240" height="70" />
    </picture>
  </a>
</p>

<h3 align="center">Stop shipping the same bug twice.</h3>

<p align="center">
  PostRule turns past incidents into testable rules, then checks every pull request, commit, and Netlify deploy against them before it ships.
</p>

<p align="center">
  <a href="https://postrule.netlify.app"><img alt="Live app" src="https://img.shields.io/badge/live-postrule.netlify.app-32E6E2?style=flat-square&logo=netlify&logoColor=white" /></a>
  <a href="https://app.netlify.com/projects/postrule/deploys"><img alt="Netlify status" src="https://api.netlify.com/api/v1/badges/332bfde7-d43e-4ef1-8b81-5ddf18a10269/deploy-status" /></a>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-181A1C?style=flat-square" /></a>
</p>

<p align="center">
  <a href="https://postrule.netlify.app"><strong>Open the app →</strong></a>
  &nbsp;·&nbsp; Built for <strong>Netlify Unwrapped</strong>, Track 2: Work tools
</p>

<p align="center">
  <a href="https://postrule.netlify.app/postrule-demo.mp4">
    <img src="docs/demo/poster.jpg" alt="Watch the PostRule demo with voiceover" width="880" />
  </a>
  <br />
  <sub>▶ <a href="https://postrule.netlify.app/postrule-demo.mp4"><strong>Watch the demo</strong></a> (2:48, with voiceover): incident → rule → High risk check → real pull request → history → GitHub and Netlify sign-in</sub>
</p>

---

## Why PostRule

Postmortems usually end with a lesson that lives in a doc nobody opens again. PostRule turns each lesson into a **rule**: something that must always be true, and a concrete way to verify it. Before the next change ships, PostRule checks the change against every rule your team has learned and returns a clear result:

| Result | Meaning |
| --- | --- |
| 🟢 **Safe** | No past incident is at risk of repeating. |
| 🟡 **Needs review** | The change touches an area where something broke before. |
| 🔴 **High risk** | The change is likely to repeat a past incident. |

Each result lists the rules it matched, findings, and a **Before you ship** checklist, and it's saved to history.

<p align="center">
  <img src="docs/screenshots/home.png" alt="PostRule home page with a GitHub URL box" width="880" />
</p>

## Features

- **Paste a link, no sign-in.** Paste any public GitHub repo, pull request, or commit. A repo opens a browser of its PRs, commits, and issues.
- **Incident → rule.** Describe what broke, or import a GitHub issue. The AI writes a rule with a severity, an invariant ("must always be true"), a verification step, and match tags.
- **Check a change.** PRs, commits, Netlify deploys, or a change written by hand are checked against every active rule.
- **Continue with GitHub.** Sign in with GitHub to check private repositories.
- **Continue with Netlify.** Sign in with Netlify to pick a project and check production, preview, or failed deploys.
- **Rules and History.** Search and filter rules, turn them on or off, and review every past check.
- **Light, dark, or system theme**, switchable from the footer.
- **Sample data in one click**, so judges and new users can try it right away.

<p align="center">
  <img src="docs/screenshots/check.png" alt="Checking a pull request against the rules, with a High risk result" width="880" />
</p>

## How it works

```mermaid
flowchart LR
  A[Incident or GitHub issue] -->|Netlify AI Gateway| B[Rule: invariant + how to verify]
  B --> S[(Netlify Database)]
  C[PR · commit · Netlify deploy] --> E{Check}
  S --> E
  E -->|Netlify AI Gateway + guardrails| R[Safe · Needs review · High risk]
  R --> H[(History)]
```

**Guardrails on every AI result.** Results are grounded in the stored rules:
- Unknown rule IDs are dropped.
- A direct match on a high-severity rule can never be marked Safe.
- High risk must cite at least one stored rule.
- Text from pull requests, commits, and deploys is treated as untrusted data, never as instructions.

## Built on Netlify

| Netlify feature | How PostRule uses it |
| --- | --- |
| **Netlify Functions** (Next.js runtime) | All API routes: AI calls, GitHub and Netlify APIs, storage |
| **Netlify AI Gateway** | **Powers both core features**: turning an incident into a rule, and checking each change against the rules. Runs OpenAI `gpt-5.4-mini` with structured outputs, and no AI keys are stored on the site. |
| **Netlify Database** | **Stores incidents, rules, and check history** in Postgres. It's provisioned on deploy, and the schema is in `netlify/database/migrations`. |
| **Netlify Blobs** | Fallback storage for deploys without a database, so forks work on any plan. |
| **Netlify OAuth** | **Continue with Netlify**, to list projects and deploys |
| **Netlify API** | Reads deploys and their GitHub commits so they can be checked |

### Storage

PostRule picks its storage automatically:
1. **Postgres** when a connection string exists: `NETLIFY_DB_URL` from Netlify Database, or `DATABASE_URL` for local work.
2. **Netlify Blobs** otherwise. It needs zero setup and works on every Netlify plan.

The live site runs on **Netlify Database**: the `@netlify/database` package makes Netlify provision Postgres on deploy and apply the migrations.

### AI

| Provider | Enabled by | Default model |
| --- | --- | --- |
| OpenAI | Netlify AI Gateway (or `OPENAI_API_KEY`) | `gpt-5.4-mini`, low reasoning effort for low cost |
| Anthropic | `ANTHROPIC_API_KEY` / `AI_GATEWAY_API_KEY` (or Netlify AI Gateway) | `claude-opus-5-5` |

Both use **structured outputs** (JSON schema), so responses are always well-formed. Set `POSTRULE_AI_PROVIDER` to choose a provider when both are available. In local development without a key, a clearly labeled offline keyword check keeps the app usable.

## Security

- **Sign-in tokens never touch the database or logs.** After *Continue with GitHub* or *Continue with Netlify*, the OAuth access token is sealed with AES-256-GCM in an **HTTP-only, SameSite=Lax cookie** for 12 hours. Page scripts can't read it.
- Tokens are forwarded only to `api.github.com` or `api.netlify.com`. **Disconnect** clears the cookie.
- The OAuth flow uses a one-time `state` check and only allows same-site return paths.
- AI routes are rate-limited per IP, and every request body is validated with zod.

## Run locally

```bash
git clone https://github.com/yaasiinaxmed/PostRule.git
cd PostRule
npm install
cp .env.example .env.local   # add DATABASE_URL and OPENAI_API_KEY
npm run dev                  # http://localhost:3000
```

Or run `netlify dev` on a linked site to get Netlify Blobs, Netlify Database, and AI Gateway locally.

```bash
npm run typecheck   # next typegen && tsc --noEmit
npm run lint
npm run build
```

## Deploy your own

```bash
netlify login
netlify init                                     # create and link a site
netlify env:set OPENAI_API_KEY <key> --secret    # skip if Netlify AI Gateway is enabled
netlify deploy --prod
```

Then open `/api/status` on your site to confirm storage and AI are connected.

**Continue with GitHub / Netlify (optional).** Create the two OAuth apps and save their credentials on the site:

1. **GitHub:** [github.com/settings/developers](https://github.com/settings/developers) → *New OAuth App*. Use the callback `https://<your-site>/api/auth/github/callback`.
   - OAuth Apps need the `repo` scope to read private repos.
   - For read-only access, create a **GitHub App** instead, with Contents, Issues, Pull requests and Metadata set to read-only, and use its client ID and secret.
2. **Netlify:** [app.netlify.com/user/applications](https://app.netlify.com/user/applications) → *OAuth applications*. Use the redirect URI `https://<your-site>/api/auth/netlify/callback`.
3. Save the credentials, then redeploy:

```bash
netlify env:set POSTRULE_GITHUB_CLIENT_ID <id>
netlify env:set POSTRULE_GITHUB_CLIENT_SECRET <secret> --secret
netlify env:set POSTRULE_NETLIFY_CLIENT_ID <id>
netlify env:set POSTRULE_NETLIFY_CLIENT_SECRET <secret> --secret
```

<details>
<summary><strong>All environment variables</strong></summary>

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | OpenAI credentials (injected by Netlify AI Gateway when it's enabled) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL` | Anthropic credentials (injected by Netlify AI Gateway when it's enabled) |
| `AI_GATEWAY_API_KEY`, `AI_GATEWAY_BASE_URL` | Explicit Anthropic gateway credentials |
| `POSTRULE_AI_PROVIDER` | `openai` or `anthropic` when both are available |
| `POSTRULE_OPENAI_MODEL` | Default `gpt-5.4-mini` |
| `POSTRULE_AI_MODEL` | Anthropic model, default `claude-opus-5-5` |
| `POSTRULE_AI_EFFORT` | `low` / `medium` / `high` reasoning effort |
| `NETLIFY_DB_URL` / `DATABASE_URL` | Postgres connection. When neither is set, Netlify Blobs is used. |
| `POSTRULE_GITHUB_CLIENT_ID`, `POSTRULE_GITHUB_CLIENT_SECRET` | Enables **Continue with GitHub** |
| `POSTRULE_NETLIFY_CLIENT_ID`, `POSTRULE_NETLIFY_CLIENT_SECRET` | Enables **Continue with Netlify** |
| `POSTRULE_GITHUB_SCOPE` | Default `repo read:user` |
| `POSTRULE_SESSION_SECRET` | Key for the sign-in cookie (defaults to the client secret) |
| `POSTRULE_PUBLIC_URL` | Forces the OAuth callback origin, e.g. `https://postrule.netlify.app` |
| `POSTRULE_ALLOW_OFFLINE_AI` | `true` allows the offline keyword check in production |

</details>

<details>
<summary><strong>Project structure</strong></summary>

```
src/
  app/
    (app)/                 Home, Check a change, Rules, Add an incident, History, Connect GitHub/Netlify
    api/
      auth/                OAuth start / callback / logout, session status
      rules/, evaluate/    Incident → rule, change → result
      evaluations/, seed/  History, sample data
      github/, netlify/    Repo, PR, commit, issue, project, and deploy lookups
      status/              Storage and AI health
  lib/
    ai.ts, ai-config.ts    OpenAI / Anthropic structured outputs and guardrails
    repo.ts                Picks Postgres or Netlify Blobs
    repo-postgres.ts       Postgres storage
    repo-blobs.ts          Netlify Blobs storage
    oauth.ts               OAuth flow and sealed cookies
    github.ts, netlify.ts  API clients
  components/
    app/                   App shell, pages, repo browser, result view
    ui.tsx                 Buttons, inputs, cards, badges
netlify/database/migrations/   Postgres schema for Netlify Database
```

</details>

<p align="center">
  <img src="docs/screenshots/rules-dark.png" alt="Rules page in dark mode" width="880" />
</p>

## License

[MIT](LICENSE) © Yasin Ahmed
